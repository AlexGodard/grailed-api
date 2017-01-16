var express = require('express');
var schedule = require('node-schedule');
var bodyParser = require('body-parser');
var db = require('./db');

var port = process.env.PORT || 8080;
var app = express();

// configure app to use bodyParser()
// this will let us get the data from a POST
app.use(bodyParser.urlencoded({
  extended: true
}));
app.use(bodyParser.json());

app.use(express.static(__dirname + '/public'));
app.use(require('./controllers'));

app.listen(port, function() {
  console.log("Listening on port " + port + "...");
});
