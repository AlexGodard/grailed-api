var mongoose = require('mongoose');

var ListingSchema = new mongoose.Schema({
  id: Number,
  title: String,
  elapsedTime: String,
  bumpedTime: String,
  photos: Array,
  designer: String,
  //category: String,
  size: String,
  description: String,
  salePrice: Number,
  priceDrops: Array,
  shippingTo: String,
  shippingPrice: Number,
  addedToFittingRoomCount: Number,
  seller: {
    id: Number,
    username: String,
    boughtAndSoldCount: Number,
    itemAsDescribedScore: Number,
    fastShipperScore: Number,
    communicationScore: Number,
    score: Number,
    location: String,
    heightAndWeight: String
  },
  canMakeOffer: Boolean,
  canBuyNow: Boolean,
  canAskQuestion: Boolean,
  comments: [{
    authorId: Number,
    elapsedTime: String,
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
