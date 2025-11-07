const mongoose = require('mongoose');
const { type } = require('../Validation/DoctorRegister_Validation');
const Schema = mongoose.Schema

// User schema for patient and admin
const UserSchema = new Schema({
  name: {
    type: String,
    required: true,
    trim: true,
  },

  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
  },

   phone: {
        type: Number,
        required: true
    },
  password: {
    type: String,
    required: true,
  },
  is_verified:{
    type:Boolean,
    default:false
  },
  role: {
    type: String,
    enum: ['patient', 'admin'],
    default: 'patient',
  },
image:{
  type:String
},
isDeleted: {
  type: Boolean,
  default: false,
}

}, {
    timestamps: true
});


const UserModel = mongoose.model('useradmin', UserSchema)
module.exports = UserModel
