var express = require('express'),
  router = express.Router();

router.use('/listings', require('./listings'));

router.get('/', function(req, res) {
  // Query to website for data
  res.send("Hello World!");
});

module.exports = router;
