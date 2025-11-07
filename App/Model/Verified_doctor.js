const { ObjectId } = require("bson");
const mongoose = require("mongoose");
const verifiedDoctor = new mongoose.Schema({
    doctor_id:{
        type:ObjectId,
        required:true,
    },
    isverified:{
         type:Boolean,
         default:false
    }
},{
    timestamps:true
});
module.exports = mongoose.model("verified_doctor",verifiedDoctor)