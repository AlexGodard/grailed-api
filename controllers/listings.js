var express = require('express'),
  mongoose = require('mongoose'),
  router = express.Router(),
  request = require('request'),
  Listing = require('../models/listing'),
  cheerio = require('cheerio');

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
  listing.elaspedTime = $('#showtime').text().trim();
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
  listing.priceHistory = [];
  $('.showprice div').each(function(index, value) {
    listing.priceHistory.push($(this).text().trim().slice(1));
  });
  if ($('.showprice').text().indexOf('(sale price)') != -1) {
    // Rips off anything that is not a digit
    listing.salePrice = $('.showprice').text().replace(/[^0-9]/g,
      '');
  }
  // Two possibilities : Fitting room + shipping text, or shipping text only
  if ($('#spacer').length) {
    var shippingText = $('#spacer')[0].nextSibling.nodeValue;
    listing.shippingTo = shippingText.substring(shippingText.indexOf(
      'to ') + 3, shippingText.indexOf('.'));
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
    switch ($(this).text()) {
      case 'purchase':
        listing.canBuyNow = true;
        break;
      case 'make an offer':
        listing.canMakeOffer = true;
        break;
      case 'ask a question':
        listing.canAskQuestion = true;
    }
  });
  listing.comments = [];
  $('#showcomments .comment').each(function(index, value) {
    var comment = {};
    comment.timeElapsed = $('.cdate', this).text().trim().replace(
      ' /', '');
    var temp = $('.cusername', this).text().replace('BY', '').trim();
    comment.author = temp.substring(0, temp.indexOf('\n'));
    comment.message = $('.cmessage', this).text().trim().substring(
      1, $('.cmessage', this).text().trim().length - 1);
    listing.comments.push(comment);
  });

  return callback(null, listing);
}

module.exports = router;
