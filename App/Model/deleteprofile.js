const mongoose = require('mongoose');
const { type } = require('../Validation/DoctorRegister_Validation');
const { required } = require('joi');

const deleteSchema = new mongoose.Schema({
    name:{
      type:String,
      required:true  
    },
    email:{
        type:String,
        required:true
    },
    phone:{
        type:String,
        required:true
    },
    image:{
        type:String,
        required:true
    },
    role:{
      type:String
    }
},
{
    timestamps:true
});

module.exports = mongoose.model('deleteschema',deleteSchema);

