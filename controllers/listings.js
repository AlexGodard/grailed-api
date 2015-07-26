var express = require('express'),
  mongoose = require('mongoose'),
  router = express.Router(),
  request = require('request'),
  Listing = require('../models/listing'),
  cheerio = require('cheerio'),
  querystring = require('querystring');

router.get('/page/:number', function(req, res) {
  // Query string params parsing
  var designers = 'all';
  var locations = 'all';
  var sizes, key;
  var categories = {};
  if (req.query.designers)
    designers = req.query.designers;
  if (req.query.categories) {
    var splitCategories = req.query.categories;

    if (typeof splitCategories === 'object') { // One/multiple cat, sizes
      for (var i = 0; i < splitCategories.length; i++) {
        sizes = splitCategories[i].split('-');
        key = sizes.shift();
        // Remove category from sizes array
        categories[key] = sizes;
      }
    } else if (typeof splitCategories == 'string') { // One cat, no sizes
      sizes = splitCategories.split('-');
      key = sizes.shift();
      categories[key] = sizes;
    }
  }

  if (req.query.locations)
    locations = req.query.locations;

  // Buidling the query string
  var queryString = {};
  if (designers == 'all') {
    queryString['filters[designers]'] = designers;
  } else {
    queryString['filters[designers][]'] = designers;
  }

  queryString.category_page = req.params.number;
  queryString.sorting = req.query
    .sorting || 'defa';
  if (Object.keys(categories).length) {
    // If tops has no sizes, show all tops, but nothing else
    if (categories.tops) {
      if (categories.tops.length > 0)
        queryString['filters[categories][tops][]'] = categories.tops;
      else {
        queryString['filters[categories][tops]'] = 'all';
      }
    }
    if (categories.bottoms) {
      if (categories.bottoms.length > 0)
        queryString['filters[categories][bottoms][]'] = categories.bottoms;
      else {
        queryString['filters[categories][bottoms]'] = 'all';
      }
    }
    if (categories.outerwear) {
      if (categories.outerwear.length > 0)
        queryString['filters[categories][outerwear][]'] = categories.outerwear;
      else {
        queryString['filters[categories][outerwear]'] = 'all';
      }
    }
    if (categories['raw+denim']) {
      if (categories['raw+denim'].length > 0)
        queryString['filters[categories][raw+denim][]'] = categories[
          'raw+denim'];
      else {
        queryString['filters[categories][raw+denim]'] = 'all';
      }
    }
    if (categories.footwear) {
      if (categories.footwear.length > 0)
        queryString['filters[categories][footwear][]'] = categories.footwear;
      else {
        queryString['filters[categories][footwear]'] = 'all';
      }
    }
    if (categories.accessories) {
      if (categories.accessories.length > 0)
        queryString['filters[categories][accessories][]'] = categories.accessories;
      else {
        queryString['filters[categories][accessories]'] = 'all';
      }
    }
    if (categories.suiting) {
      if (categories.suiting.length > 0)
        queryString['filters[categories][suiting][]'] = categories.suiting;
      else {
        queryString['filters[categories][suiting]'] = 'all';
      }
    }
  } else {
    queryString['filters[categories]'] = 'all';
  }

  if (locations !== 'all') {
    queryString['filters[locations][]'] = locations;
  } else {
    queryString['filters[locations]'] = locations;
  }

  // Preparing the request options
  var options = {
    url: 'http://www.grailed.com/?' + querystring.stringify(queryString),
    headers: {
      'Accept': 'text/javascript',
      'X-Requested-With': 'XMLHttpRequest'
    }
  };
  request(options, function(error, response, html) {
    if (!error && response.statusCode == 200) {
      // Response is not JSON but JavaScript with garbage. Have to filter this out
      var string = html.substring(html.indexOf("'append', ") + 10,
        html.lastIndexOf(
          "$('#pro") - 3);
      res.send(JSON.parse(string));
    } else {
      res.send("Error : " + response.statusCode + "\n");
    }
  });
});

router.get('/:id', function(req, res) {
  // Query to website for data
  request('http://www.grailed.com/listings/' + req.params.id, function(
    error, response, html) {
    if (!error && response.statusCode == 200) {
      // Parse the HTML into an object
      parse(html, req.params.id, function(err, data) {
        if (err)
          res.json({
            'errorMessage': err
          });
        // Create new instance of Listing
        var listing = new Listing(data);
        // Try and find one with the ID
        Listing.findOne({
            'id': req.params.id
          },
          function(error, doc) {
            // If not found in DB, create a doc
            if (error) {
              res.json(err);
            } else if (!doc) {
              Listing.create(listing, function(err,
                insertedListing) {
                if (err) {
                  res.json({
                    'error': err
                  });
                } else {
                  console.log("Inserted!");
                  res.json(insertedListing);
                }
              });
            } else {
              console.log("No insert done here.");
              // Already cached, we just send it back in the response
              res.json(listing);
            }
          });
      });
    } else {
      res.send("Error : " + response.statusCode + "\n");
    }
  });
});

function parse(html, id, callback) {
  var $ = cheerio.load(html);

  if ($('#removed').length) {
    return callback("The listing has been removed", id);
  }
  var listing = {};
  listing.id = id;
  listing.elapsedTime = $('#showtime').text().trim();
  listing.photos = [];
  $('.slides a').each(function(index, value) {
    listing.photos.push($(this).attr('href'));
  });
  listing.title = $('#showtitle').text().trim();
  listing.designer = $('#showdesigner a').text();
  listing.category = $('#showcategory').text().trim();
  listing.size = $('.showsize').text().trim().replace(
    '| Size ', '');
  listing.description = $('#showdd p').text().trim();
  listing.priceDrops = [];

  if ($('.showprice').text().indexOf('(sale price)') != -1) { // Sold
    // Rips off anything that is not a digit
    listing.salePrice = $('.showprice').text().replace(/[^0-9]/g,
      '');
  } else if ($('.showprice div').length !== 0) {
    $('.showprice div').each(function(index, value) { // Price drops, not sold
      listing.priceDrops.push($(this).text().trim().slice(1));
    });
  } else {
    // First and only price, not sold
    listing.priceDrops.push($('.showprice').text().replace(/[^0-9]/g, ''));
  }
  // Two possibilities : Fitting room + shipping text, or shipping text only
  if ($('#spacer').length) {
    var shippingText = $('#spacer')[0].nextSibling.nodeValue;
    listing.shippingTo = shippingText.substring(shippingText.indexOf(
      'to ') + 3, shippingText.indexOf(' All'));
    listing.shippingPrice = shippingText.replace(/[^0-9]/g, '');
    listing.addedToFittingRoomCount = $('#purchaseprice').text().slice(
      0, $('#purchaseprice').text().indexOf(" ")).trim();
  } else {
    listing.shippingTo = $('#purchaseprice').text().substring($(
        '#purchaseprice')
      .text().indexOf(
        'to ') + 3, $('#purchaseprice').text().indexOf('.')).trim();
    listing.shippingPrice = $('#purchaseprice').text().replace(/[^0-9]/g,
      '');
    listing.addedToFittingRoomCount = 0;
  }
  listing.seller = {};
  listing.seller.id = $('#seemore a').attr('href').substring(7,
    $('#seemore a').attr('href').indexOf('-'));
  listing.seller.username = $('#seemore a').text().substring($(
      '#seemore a').text().indexOf(' ') + 1, $('#seemore a').text()
    .indexOf(
      '\''));
  listing.seller.boughtAndSoldCount = $('.bought-and-sold').text().replace(
    /[^0-9]/g, '');
  // Setting everything to false by default
  listing.canMakeOffer = false;
  listing.canBuyNow = false;
  listing.canAskQuestion = false;
  $('#actionlinks a').each(function(index, value) {
    switch ($(this).text().trim()) {
      case 'Purchase With':
        listing.canBuyNow = true;
        break;
      case 'Make An Offer':
        listing.canMakeOffer = true;
        break;
      case 'ask a question':
        listing.canAskQuestion = true;
    }
  });
  listing.comments = [];
  $('#showcomments .comment').each(function(index, value) {
    var comment = {};
    comment.elapsedTime = $('.cdate', this).text().trim().replace(
      ' /', '');
    var cusername = $('.cusername', this);
    comment.authorId = $('a', this).attr('href').substring(7, $('a', this).attr(
      'href').indexOf('-'));
    var temp = cusername.text().replace('BY', '').trim();
    comment
      .author = temp.substring(0, temp.indexOf('\n'));
    comment.message = $(
      '.cmessage', this).text().trim().substring(
      1, $('.cmessage', this).text().trim().length - 1);
    listing.comments.push(
      comment);
  });

  return callback(null, listing);
}

module.exports = router;
