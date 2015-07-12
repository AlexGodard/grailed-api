var mongoose = require('mongoose');

var ListingSchema = new mongoose.Schema({
  id: Number,
  seller_id: Number,
  title: String,
  timeElapsed: String,
  photos: Array,
  designer: String,
  category: String,
  size: String,
  description: String,
  salePrice: Number,
  priceHistory: Array,
  shippingTo: String,
  shippingPrice: Number,
  addedToFittingRoomCount: Number,
  seller: {
    id: Number,
    username: String,
    boughtAndSoldCount: Number
  },
  canMakeOffer: Boolean,
  canBuyNow: Boolean,
  canAskQuestion: Boolean,
  comments: [{
    timeElapsed: String,
    author: String,
    message: String
  }],
});

// Create new listing in your database and return its id
ListingSchema.methods.create = function(listing, callback) {
  // Check if already exists
  listing.save(function(err, listing) {
    if (err) callback(err, null);
    console.log("Saved!");
    callback(null, listing);
  });
};
module.exports = mongoose.model('Listing', ListingSchema);
