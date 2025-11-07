const mongoose = require("mongoose");
const doctorSchema = new mongoose.Schema({
name:{
    type:String,
    require:true
},
email:{
    type:String,
    require:true,
    unique:[true,"Email must be unique....."]
},
password:{
    type:String,
    require:true
},
phone:{
 type:String,
 require:true,
 unique:[true,"Phone number must be unique......."]
},
profileimage:{
    type:String
},
city:{
    type:String,
    require:true
},
address:{
    type:String,
    require:true
},
specialization:{
    type:[String],
    require:true,
    enum:['Cardiologists','Dermatologist', 'ENT', 'Neurologist', 'General Physician', 'Pediatrician', 'Orthopedics', 'Psychiatrist']
},
board:{
    type:[String],
    enum:['National Medical Commission (NMC)','Medical Assessment and Rating Board (MARB)','Ethics and Medical Registration Board (EMRB)','Under-Graduate Medical Education Board (UGMEB)','Under-Graduate Medical Education Board (UGMEB)',
        ' West Bengal Medical Council (WBMC)'],
    require:true
},
degree:{
    type:String,
    require:true
},
experience: {
  type: Number,
  required: true
},

role:{
    type:String,
    enum:['doctor'],
    default:'doctor'
},

 // ✅ Add these two important flags:
  isverified: {
    type: Boolean,
    default: false
  },
  isapproved: {
    type: Boolean,
    default: false
  },
  isrejected: {
  type: Boolean,
  default: false
},
  isDeleted: {
    type: Boolean,
    default: false,
  }

},{
    timestamps:true
});
module.exports = mongoose.model("doctor",doctorSchema);