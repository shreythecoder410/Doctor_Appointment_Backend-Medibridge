const mongoose = require("mongoose")
const appointmentSchema = new mongoose.Schema({
  patientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'useradmin', // reference to patient
    required: true
  },
  doctor_availableId:{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'avaibility', // reference to patient
    required: true 
  },
  date: {
    type: Date,
    required: true
  },
  timeSlot: {
    type: String, // e.g., "10:30 AM"
    required: true
  },
  reason: {
    type: String
  },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'cancelled', 'completed'],
    default: 'pending'
  },
 
},{
  timestamps:true
});

module.exports = mongoose.model("appointment",appointmentSchema);