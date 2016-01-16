var mongoose = require('mongoose');

var DesignerSchema = new mongoose.Schema({
  id: Number,
  name: String
});

// Create new Designer in your database and return its id
DesignerSchema.methods.create = function(designer, callback) {
  // Check if already exists
  designer.save(function(err, designer) {
    if (err) callback(err, null);
    console.log("Designer saved!");
    callback(null, designer);
  });
};
module.exports = mongoose.model('Designer', DesignerSchema);
