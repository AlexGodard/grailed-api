var express = require('express'),
   mongoose = require('mongoose'),
   router = express.Router(),
   request = require('request'),
   Listing = require('../models/listing'),
   cheerio = require('cheerio'),
   querystring = require('querystring');

// /page/1?categories=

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
   queryString.sort = req.query.sorting || 'price_updated_at';

   switch (req.query.sorting){
      case 'defa': queryString.sort = 'price_updated_at';
         break;
      case 'date': queryString.sort = 'created_at';
         break;
      case 'lowp': queryString.sort = 'price';
         break;
      case 'high': queryString.sort = 'price';
         break;
      case 'most': queryString.sort = 'followerno';
         break;
   }
   if (req.query.sorting == 'lowp')
      queryString.order = 'asc';
   else {
      queryString.order = 'desc'
   }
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
      if (categories['rawdenim']) {
         if (categories['rawdenim'].length > 0)
            queryString['filters[categories][raw\+denim][]'] = categories['rawdenim'];
         else {
            queryString['filters[categories][raw\+denim]'] = 'all';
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

   console.log(querystring.stringify(queryString));

   // Preparing the request options
   var options = {
      url: 'http://www.grailed.com/api/listings/grailed?' + querystring.stringify(queryString).replace("%2B", "+"), // the "+" can't be encoded, %2B doesn't get results
      headers: {
         'Accept': 'text/javascript',
         'X-Requested-With': 'XMLHttpRequest'
      }
   };
   request(options, function(error, response, html) {

      if (!error && response.statusCode == 200) {
         res.send(html);
      } else {
         res.send("Error : " + response.statusCode + "\n");
      }
   });
});

router.get('/:id', function(req, res) {
   // Query to website for data
   request('http://www.grailed.com/listings/' + req.params.id, function(error, response, html) {
      if (!error && response.statusCode == 200) {
         // Parse the HTML into an object
         parse(html, req.params.id, function(err, data) {
            if (err) res.json({
               'errorMessage': err
            });
            // Create new instance of Listing
            var listing = new Listing(data);
            // Try and find one with the ID
            Listing.findOne({
               'id': req.params.id
            }, function(error, doc) {
               // If not found in DB, create a doc
               if (error) res.json(err);
               else if (!doc) {
                  Listing.create(listing, function(err, insertedListing) {
                     if (err) res.json({
                        'error': err
                     });
                     else {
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
   listing.elapsedTime = $('.time').eq(0).text().trim();
   listing.bumpedTime = $('.time').eq(1).text().trim();
   listing.photos = [];
   $('.listing-photo-item img').each(function(index, value) {
      listing.photos.push($(this).attr('src'));
   });
   listing.title = $('.listing-title').text().trim();
   listing.designer = $('.designer a').text();
   listing.size = $('.listing-size').text().substr(3, $('.listing-size').text().indexOf('/') - 3).trim();

   listing.description = $('.listing-description').html().substr($('.listing-description').html().indexOf('<p>'));
   listing.priceDrops = [];

   if ($('.price-drops').text().indexOf('(sale price)') != -1) { // Sold
      // Rips off anything that is not a digit
      listing.salePrice = $('.price-drops').text().replace(/[^0-9]/g, '');
   } else {
      $('.price-drop').each(function(index, value) { // Price drops, not sold
         listing.priceDrops.push($(this).text().trim().slice(1));
      });
      listing.priceDrops.push($('.price').text().trim().slice(1));
   }
   listing.addedToFittingRoomCount = $('.listing-followers').text().replace(/[^0-9]/g, '');
   // Two possibilities : Fitting room + shipping text, or shipping text only
   var shippingText = $('.listing-shipping p').text();
   listing.shippingTo = shippingText.substring(shippingText.indexOf('to ') + 3, shippingText.indexOf(' All'));
   listing.shippingPrice = shippingText.replace(/[^0-9]/g, '');

   // Setting everything to false by default
   listing.canMakeOffer = false;
   listing.canBuyNow = false;
   listing.canAskQuestion = false;
   $('.listing-cta a').each(function(index, value) {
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
   $('.comment-list-item').each(function(index, value) {
      var comment = {};
      comment.elapsedTime = $('.comment-date', this).text().trim();
      comment.authorId = $('.comment-author a', this).attr('href').substring(7, $('a', this).attr('href').indexOf('-'));
      comment.author = $('.comment-author', this).text().trim();
      comment.message = $('.comment-body', this).text().trim();
      listing.comments.push(comment);
   });

   // Seller info
   listing.seller = {};
   listing.seller.id = $('.user-widget.medium a').attr('href').substring(7, $('.user-widget.medium a').attr('href').indexOf('-'));
   listing.seller.username = $('.user-widget.medium a').attr('href').substring($('.user-widget.medium a').attr('href').indexOf('-') + 1, $('.user-widget.medium a').attr('href').indexOf('/wardrobe'));
   listing.seller.boughtAndSoldCount = $('.bought-and-sold').text().replace(/[^0-9]/g, '');
   listing.seller.itemAsDescribedScore = $('.item-as-described').text().replace(/[^0-9./]/g, '').substr(0, $('.item-as-described').text().replace(/[^0-9./]/g, '').indexOf('/'));
   listing.seller.fastShipperScore = $('.fast-shipping').text().replace(/[^0-9./]/g, '').substr(0, $('.fast-shipping').text().replace(/[^0-9./]/g, '').indexOf('/'));
   listing.seller.communicationScore = $('.communication_average').text().replace(/[^0-9./]/g, '').substr(0, $('.communication_average').text().replace(/[^0-9./]/g, '').indexOf('/'));
   listing.seller.score = $('.seller-score-top a').text().substr(0, $('.seller-score-top a').text().indexOf("/"));
   listing.seller.heightAndWeight = $('.dimensions').text().replace(/(?:\r\n|\r|\n)/g, ' ').trim();
   listing.seller.location = $('.user-location').text().trim();

   return callback(null, listing);
}

module.exports = router;
