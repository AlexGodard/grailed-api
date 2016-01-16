var express = require('express');
var router = express.Router();
var request = require('request');
var cheerio = require('cheerio');

router.use('/listings', require('./listings'));

router.get('/', function(req, res) {
   // Query to website for data
   res.send("Hello World!");
});

router.get('/designers/', function(req, res) {
   request('http://www.grailed.com/', function(error, response, html) {
      if (!error && response.statusCode == 200) {
         // Parse the HTML into an object
         parseDesigners(html, function(err, data) {
            if (err) res.json({
               'errorMessage': err
            });
            console.log("hello");
            res.send(data);
         });
      } else {
         res.send("Error : " + response.statusCode + "\n");
      }
   });
});

function parseDesigners(html, callback) {
   var $ = cheerio.load(html);
   var id, name;
   var text;
   var designersArray = [];
   $('.designerselected').each(function(index) {
      /*id = $(this).attr('data-id');
      name = $(this).text().replace(/(\r\n|\n|\r)/gm, "");
      designersArray.push({
         'id': id,
         'name': name
      });*/
      // Copy paste output into string.xml of Android project (Once a week? Once a month?)
      text += "<item>" + $(this).attr('data-id') + "@" + $(this).text().replace(/(\r\n|\n|\r)/gm, "") + "</item>\n";
   });
   console.log(text);
   return callback(null, designersArray);
}

module.exports = router;
