var http = require('http');
var express = require('express');
var cheerio = require('cheerio');
var request = require('request');

var app = express();

app.get('/listings/:id', function(req, res) {
  // Query to website for data
  request('http://www.grailed.com/listings/' + req.params.id, function(
    error,
    response, html) {
    if (!error && response.statusCode == 200) {
      $ = cheerio.load(html);
      var listing = {};

      listing.showtime = $('#showtime').text();
      listing.photos = [];
      $('.slides a').each(function(i, element) {
        listing.photos.push($(this).attr('href'));
      });

      console.log(listing);
      // Sending the response in JSON
      res.send(html);
    } else {
      res.send("Error : " + response.statusCode + "\n");
    }

  });
});

app.listen(8080);
