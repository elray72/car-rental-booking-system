const mongoose = require('mongoose');

const STATUS = ['Active', 'Retired'];
const TAGS = [
  'small',
  'medium',
  'large',
  'suv',
  'van',
  'ute',
  'ev',
  'hybrid',
  'luxury',
  'sports',
  'featured',
];

const carSchema = new mongoose.Schema({
  nickname: { type: String, required: true, trim: true },
  rego: { type: String, required: true, unique: true, trim: true, uppercase: true },
  make: { type: String, required: true, trim: true },
  model: { type: String, required: true, trim: true },
  year: { type: Number, required: true },
  color: { type: String, required: true, trim: true },
  dailyRate: { type: Number, required: true, default: 0 },
  location: { type: mongoose.Schema.Types.ObjectId, ref: 'Location', required: true },
  tags: {
    type: [
      {
        type: String,
        enum: TAGS,
      },
    ],
    default: [],
  },
  status: { type: String, enum: STATUS, default: 'Active' },
  image: {
    data: { type: Buffer, select: false },
    contentType: { type: String },
  },
});

// Keep the picture bytes out of JSON. The page loads them from the image route.
carSchema.set('toJSON', {
  transform(doc, ret) {
    ret.hasImage = Boolean(ret.image && ret.image.contentType);
    delete ret.image;
    return ret;
  },
});

module.exports = mongoose.model('Car', carSchema);
module.exports.STATUS = STATUS;
module.exports.TAGS = TAGS;
