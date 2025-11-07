const { default: mongoose } = require("mongoose");

const availabilitySchema = new mongoose.Schema({
  doctorId:{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'doctor', // reference to patient
    required: true
  },
  day: {
    type: String,
    enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    required: true
  },
  location: {
  type: String,
  required: true
},

  sessions: [
    {
      tag: {
        type: String,
        enum: ['Morning', 'Afternoon', 'Evening', 'Midnight'],
        required: true
      },
      times: [
        {
          type: String, // e.g., "09:00", "10:30"
          required: true
        }
      ]
    }
  ],
   isavailable: {
    type: Boolean,
    default: true
  }
},{timestamps:true});
module.exports =  mongoose.model("avaibility",availabilitySchema);
