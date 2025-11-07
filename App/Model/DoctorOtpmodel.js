const { string } = require("joi");
const mongoose = require("mongoose");
const otpSchema = new mongoose.Schema({
email:{
    type:String,
    require:true
},
otp:{
    type:String,
    require:true
}
// createdAt:{
//         type:Date,
//         default:Date.now,
//         expires:"10m"
//     }
},{
    timestamps: true
});
module.exports = mongoose.model("medicareotp",otpSchema);