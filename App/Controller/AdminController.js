const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const fs = require("fs");
const path = require("path");
const nodemail = require("nodemailer");
const mongoose = require("mongoose")

const doctor = require("../Model/DoctorModel");
const errorCode = require("../Helper/http_status_code");
const useradmin = require("../Model/UserModel");
const availability = require("../Model/Avaibility_Schema")
const appointment = require("../Model/appointment_Schema")

const deleteschema = require("../Model/deleteprofile");
require("dotenv").config();
const transporter = nodemail.createTransport({
  service: "gmail",
  port: process.env.EMAIL_PORT,
  secure: false,
  auth: {
    user: process.env.EMAIL,
    pass: process.env.PASSWORD
  }
})

class AdminController {
  async login(req, res) {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(statusCode.badRequest).json({ message: 'All fields are required' });
      }

      const user = await useradmin.findOne({ email: email });

      if (!user || user.role !== 'admin') {
        return res.status(statusCode.unauthorized).json({ message: 'Unauthorized access' });
      }

      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        return res.status(statusCode.badRequest).json({ message: 'Invalid credentials' });
      }

      const token = jwt.sign({
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }, process.env.Admin_Secret_key, { expiresIn: "2h" });

      res.status(errorCode.accepted).json({
        message: 'Login successful',
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          role: user.role
        },
        Token: token
      });

    } catch (err) {
      console.error(err);
      res.status(errorCode.internalServerError).json({ message: 'Login failed' });
    }
  }


  async userProfile(req, res) {
    return res.status(errorCode.ok).json({
      message: 'Admin profile',
      user: req.user
    });
  }


  async resetPasswordLink(req, res) {
    try {
      const { email } = req.body;

      if (!email) {
        return res.status(errorCode.badRequest).json({ status: false, message: "Email is required" });
      }

      const user = await useradmin.findOne({ email });
      if (!user) {
        return res.status(404).json({ status: false, message: "Email doesn't found" });
      }

      const secret = user._id + process.env.Admin_Secret_key;
      const token = jwt.sign({ userID: user._id }, secret, { expiresIn: '20m' });

      const resetLink = `${process.env.FRONTEND_HOST}/account/reset-password-confirm/${user._id}/${token}`;

      await transporter.sendMail({
        from: process.env.EMAIL_FROM,
        to: user.email,
        subject: "Password Reset Request",
        html: `
          <p>Hello ${user.name},</p>
          <p>Please click the following link to reset your password:</p>
          <a href="${resetLink}">${resetLink}</a>
          <p>This link will expire in 20 minutes.</p>
        `
      });

      res.status(errorCode.ok).json({ status: true, message: "Password reset link sent to email", resetLink });

    } catch (err) {
      console.error(err);
      res.status(errorCode.internalServerError).json({
        status: false, message: "Failed to send reset link",
        Error: err.message
      });
    }
  }


  async confirmPassword(req, res) {
    try {
      const { password, confirm_password } = req.body;
      const { id, token } = req.params;

      if (!password || !confirm_password) {
        return res.status(400).json({ message: "Both password fields are required" });
      }

      if (password !== confirm_password) {
        return res.status(400).json({ message: "Passwords do not match" });
      }

      const user = await useradmin.findById(id);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const secret = user._id + process.env.Admin_Secret_key;
      jwt.verify(token, secret); // throws error if invalid

      const hashedPassword = await bcrypt.hash(password, 10);

      await useradmin.findByIdAndUpdate(user._id, { password: hashedPassword });

      res.status(200).json({ message: "Password reset successful" });

    } catch (err) {
      console.error(err);
      res.status(500).json({
        message: "Password reset failed",
        Error: err.message
      })
    }
  }


  async updatePassword(req, res) {
    try {
      const { password } = req.body;
      const userId = req.user.id;

      if (!password) {
        return res.status(400).json({ message: 'Password is required' });
      }

      const hashedPassword = await bcrypt.hash(password, 10);
      await useradmin.findByIdAndUpdate(userId, { password: hashedPassword });

      res.status(200).json({ message: 'Password updated successfully' });

    } catch (err) {
      console.error(err);
      res.status(500).json({
        message: 'Failed to update password',
        Error: err.message
      });
    }
  }

  // async verify_doctor(req,res){
  //     try{
  //      const {id} = req.params;
  //      const doctoridexists = await verified_doctor.findOneAndUpdate({doctor_id:id},{
  //                     isverified:true
  //      },{
  //         new:true
  //      });
  //      res.status(errorCode.ok).json({
  //         Message:"Doctor verification is successfull..."
  //      })
  //     }

  //     catch (err) {
  //     console.error(err);
  //     res.status(500).json({ message: 'Doctor verification failed' ,
  //        Error:err.message
  //     },

  //     );
  //   }
  // }

  // async verify_doctor(req, res) {
  //   try {
  //     const { id } = req.params;

  //     // 1. Update verified_doctor
  //     const doctoridexists = await verified_doctor.findOneAndUpdate(
  //       { doctor_id: id },
  //       { isverified: true },
  //       { new: true }
  //     );

  //     if (!doctoridexists) {
  //       return res.status(404).json({ message: "Doctor not found in verified_doctor" });
  //     }

  //     // 2. Update doctor.isapproved = true
  //     const updatedDoctor = await doctor.findByIdAndUpdate(
  //       id,
  //       { isapproved: true },
  //       { new: true }
  //     );

  //     if (!updatedDoctor) {
  //       return res.status(404).json({ message: "Doctor not found in doctor model" });
  //     }

  //     res.status(200).json({
  //       Message: "Doctor approval successful",
  //       Doctor: updatedDoctor
  //     });
  //   } catch (err) {
  //     console.error(err);
  //     res.status(500).json({
  //       message: 'Doctor verification failed',
  //       Error: err.message
  //     });
  //   }
  // }


  async verify_doctor(req, res) {
    try {
      const { id } = req.params;

      const updatedDoctor = await doctor.findByIdAndUpdate(
        id,
        { isapproved: true },
        { new: true }
      );

      if (!updatedDoctor) {
        return res.status(404).json({ message: "Doctor not found" });
      }

      res.status(200).json({
        Message: "Doctor approval successful",
        Doctor: updatedDoctor
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({
        message: 'Doctor approval failed',
        Error: err.message
      });
    }
  }



  async getAllDoctors(req, res) {
    try {
      const all_doctors = await doctor.find().select('-password');
      res.status(errorCode.ok).json({
        Message: " All Doctor result fetched successfully......",
        Doctors: all_doctors
      });

    }
    catch (err) {
      console.error(err);
      res.status(500).json({ Error: err });
    }

  }

  async getdoctorbyid(req, res) {
    try {
      const id = req.params.id;
      const idexists = await useradmin.findById(id).select('-password');
      if (!idexists) {
        return res.status(errorCode.notFound).json({
          Message: "Doctor not found...."
        })
      }

      res.status(errorCode.accepted).json({
        Message: `${req.user.email} access this page........`,
        Doctor: idexists
      })
    }
    catch (err) {
      console.error(err);
      res.status(500).json({ Error: err });
    }

  }


  async getAllPatients(req, res) {
    try {

      const patients = await useradmin.find({ role: 'patient' }).select('-password');
      res.status(200).json({
        message: 'All patients fetched successfully',
        patients: patients
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: 'Failed to fetch patients' });
    }
  }

  async getAllPatientsbyid(req, res) {
    try {
      const id = req.params.id;
      const idexists = await useradmin.findById(id, { role: 'patient' });
      if (!idexists) {
        res.status(errorCode.notFound).json({
          Message: "Data not found..."
        })
      }
      res.status(errorCode.ok).json({
        Message: "Data fetched successfully...",
        data: idexists
      })
    }
    catch (err) {
      console.error(err);
      res.status(500).json({ message: 'Failed to fetch patients' });
    }
  }

  async doctor_dashboard(req, res) {
    try {
      res.status(errorCode.ok).json({
        Message: "Welcome to Admin dashboard...",
        User: req.user
      })
    }
    catch (error) {
      res.status(500).json({
        Message: "Error ocucured....",
        Error: error.message
      })
    }
  }

  async editprofile(req, res) {
    const profilePath = req.file.path
    try {
      const { Newname, newphone, email } = req.body;
      const emailexists = await useradmin.findOne({ email: email });
      if (!emailexists) {
        removefile(profilePath);
        return res.status(errorCode.notFound).json({
          Message: "Email does'nt exists"
        });
      }
      removefile(emailexists.image)
      await useradmin.findOneAndUpdate({ email: req.user.email }, {
        image: profilePath,
        phone: newphone,
        Newname: Newname
      });
      res.status(200).json({
        Message: "User updated successfully...."
      })
    }
    catch (error) {
      removefile(profilePath);
      res.status(500).json({
        Message: "Error ocucured....",
        Error: error.message
      })
    }
  }

  // Doctor Availability..............

  async getAllDoctorAvailability(req, res) {
    try {
      const result = await availability.aggregate([
        {
          $lookup: {
            from: "doctors",
            localField: "doctorId",   // use "doctorId" from the DB
            foreignField: "_id",
            as: "doctor"
          }
        },
        { $unwind: "$doctor" },
        {
          $project: {
            _id: 1,
            day: 1,
            sessions: 1,
            location: 1,
            isavailable: 1,
            createdAt: 1,
            "doctor.name": 1,
            "doctor.email": 1,
            "doctor.specialization": 1,
            "doctor.phone": 1
          }
        },
        { $sort: { createdAt: -1 } }
      ]);

      res.status(errorCode.ok).json({
        Message: "All doctor availability with details",
        data: result
      });
    } catch (error) {
      res.status(500).json({
        Message: "Error occurred while fetching availability",
        Error: error.message
      });
    }
  }


  // Get all appointments for all doctors..........................
  async getAllDoctorAppointments(req, res) {
    // try {
    //   const appointments = await appointment.aggregate([
    //     {
    //       $lookup: {
    //         from: "avaibilities",
    //         localField: "doctor_availableId",
    //         foreignField: "_id",
    //         as: "availability"
    //       }
    //     },
    //     { $unwind: "$availability" },
    //     {
    //       $lookup: {
    //         from: "doctors",
    //         localField: "availability.doctorId",
    //         foreignField: "_id",
    //         as: "doctor"
    //       }
    //     },
    //     { $unwind: "$doctor" },
    //     {
    //       $lookup: {
    //         from: "useradmins",
    //         localField: "patientId",
    //         foreignField: "_id",
    //         as: "patient"
    //       }
    //     },
    //     { $unwind: "$patient" },
    //     {
    //       $project: {
    //         _id: 1,
    //         date: 1,
    //         timeSlot: 1,
    //         reason: 1,
    //         status: 1,
    //         "doctor._id": 1,
    //         "doctor.name": 1,
    //         "doctor.email": 1,
    //         "doctor.specialty": 1,
    //         "patient._id": 1,
    //         "patient.name": 1,
    //         "patient.email": 1,
    //         "patient.phone": 1
    //       }
    //     }
    //   ]);

    //   res.status(200).json({
    //     message: "All doctor appointments fetched",
    //     data: appointments
    //   });

    // } catch (error) {
    //   res.status(500).json({
    //     message: "Error occurred while fetching appointments",
    //     error: error.message
    //   });
    // }


     try {
    const appointments = await appointment.aggregate([
      {
        $lookup: {
          from: "avaibilities",
          localField: "doctor_availableId",
          foreignField: "_id",
          as: "availability"
        }
      },
      { $unwind: "$availability" },
      {
        $lookup: {
          from: "doctors",
          localField: "availability.doctorId",
          foreignField: "_id",
          as: "doctor"
        }
      },
      { $unwind: "$doctor" },
      {
        $lookup: {
          from: "useradmins",
          localField: "patientId",
          foreignField: "_id",
          as: "patient"
        }
      },
      { $unwind: "$patient" },
      {
        $project: {
          _id: 1,
          date: 1,
          timeSlot: 1,
          reason: 1,
          status: 1,
          "doctor._id": 1,
          "doctor.name": 1,
          "doctor.email": 1,
          "doctor.specialization": 1,
          "patient._id": 1,
          "patient.name": 1,
          "patient.email": 1,
          "patient.phone": 1
        }
      },
      {
        $group: {
          _id: "$doctor._id",
          doctorName: { $first: "$doctor.name" },
          doctorEmail: { $first: "$doctor.email" },
         doctorSpecialty: { $first: "$doctor.specialization" },

          appointments: {
            $push: {
              _id: "$_id",
              date: "$date",
              timeSlot: "$timeSlot",
              reason: "$reason",
              status: "$status",
              patient: "$patient"
            }
          }
        }
      },
      {
        $project: {
          _id: 1,
          doctorName: 1,
          doctorEmail: 1,
          doctorSpecialty: 1,
          pending: {
            $filter: {
              input: "$appointments",
              as: "app",
              cond: { $eq: ["$$app.status", "pending"] }
            }
          },
          confirmed: {
            $filter: {
              input: "$appointments",
              as: "app",
              cond: { $eq: ["$$app.status", "confirmed"] }
            }
          },
          completed: {
            $filter: {
              input: "$appointments",
              as: "app",
              cond: { $eq: ["$$app.status", "completed"] }
            }
          },
          cancelled: {
            $filter: {
              input: "$appointments",
              as: "app",
              cond: { $eq: ["$$app.status", "cancelled"] }
            }
          }
        }
      }
    ]);

    res.status(200).json({
      message: "All doctor appointments grouped by status",
      data: appointments
    });
  } catch (error) {
    res.status(500).json({
      message: "Error occurred while fetching appointments",
      error: error.message
    });
  }
  }



  // Get today's appointments for all doctors...................
  async getTodaysAppointments(req, res) {
    try {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const end = new Date();
      end.setHours(23, 59, 59, 999);

      const appointments = await appointment.aggregate([
        {
          $match: {
            date: { $gte: start, $lte: end }
          }
        },
        {
          $lookup: {
            from: "avaibilities",
            localField: "doctor_availableId",
            foreignField: "_id",
            as: "availability"
          }
        },
        { $unwind: "$availability" },
        {
          $lookup: {
            from: "doctors",
            localField: "availability.doctorId",
            foreignField: "_id",
            as: "doctor"
          }
        },
        { $unwind: "$doctor" },
        {
          $lookup: {
            from: "useradmins",
            localField: "patientId",
            foreignField: "_id",
            as: "patient"
          }
        },
        { $unwind: "$patient" },
        {
          $project: {
            _id: 1,
            date: 1,
            timeSlot: 1,
            reason: 1,
            status: 1,
            "doctor.name": 1,
            "doctor.email": 1,
            "patient.name": 1,
            "patient.email": 1
          }
        }
      ]);

      res.status(200).json({
        message: "Today's appointments",
        data: appointments
      });

    } catch (error) {
      res.status(500).json({
        message: "Error fetching today's appointments",
        error: error.message
      });
    }
  }


  // Get specific appointment detail.....................
 async getAppointmentDetails(req, res) {
  try {
    const { id } = req.params;

    const appointmentDetails = await appointment.aggregate([
      {
        $match: {
          _id: new mongoose.Types.ObjectId(id)
        }
      },
      {
        $lookup: {
          from: "avaibilities",
          localField: "doctor_availableId",
          foreignField: "_id",
          as: "availability"
        }
      },
      { $unwind: "$availability" },
      {
        $lookup: {
          from: "doctors",
          localField: "availability.doctorId",
          foreignField: "_id",
          as: "doctor"
        }
      },
      { $unwind: "$doctor" },
      {
        $lookup: {
          from: "useradmins",
          localField: "patientId",
          foreignField: "_id",
          as: "patient"
        }
      },
      { $unwind: "$patient" },
      {
        $project: {
          _id: 1,
          date: 1,
          timeSlot: 1,
          reason: 1,
          status: 1,
          "doctor.name": 1,
          "doctor.email": 1,
          "doctor.specialty": 1,
          "patient.name": 1,
          "patient.email": 1,
          "patient.phone": 1
        }
      }
    ]);

    if (appointmentDetails.length === 0) {
      return res.status(404).json({ message: "No such appointment found" });
    }

    res.status(200).json({
      message: "Appointment detail fetched",
      data: appointmentDetails[0]
    });
  } catch (error) {
    res.status(500).json({
      message: "Error fetching appointment",
      error: error.message
    });
  }
}


async confirmAppointment(req, res) {
    try {
        const appointmentId = req.params.id;

        const appoint = await appointment.aggregate([
            {
                $match: {
                    _id: new mongoose.Types.ObjectId(appointmentId)
                }
            },
            {
                $lookup: {
                    from: "avaibilities", // Your collection name may differ
                    localField: "doctor_availableId",
                    foreignField: "_id",
                    as: "availability"
                }
            },
            { $unwind: "$availability" }
        ]);

        if (!appoint.length) {
            return res.status(404).json({ Message: "Appointment not found or invalid availability" });
        }

        await appointment.findByIdAndUpdate(appointmentId, { status: 'confirmed' });

        res.status(200).json({
            Message: "Appointment confirmed",
            Appointment: appoint[0]
        });
    } catch (error) {
        res.status(500).json({
            Message: "Error confirming appointment",
            Error: error.message
        });
    }
}



async completeAppointment(req, res) {
    try {
        const appointmentId = req.params.id;

        const appoint = await appointment.findById(appointmentId);

        if (!appoint) {
            return res.status(404).json({ Message: "Appointment not found" });
        }

        if (appoint.status !== 'confirmed') {
            return res.status(403).json({
                Message: "Only confirmed appointments can be marked as completed",
                CurrentStatus: appoint.status
            });
        }

        appoint.status = 'completed';
        await appoint.save();

        res.status(200).json({
            Message: "Appointment marked as completed"
        });
    } catch (error) {
        res.status(500).json({
            Message: "Error completing appointment",
            Error: error.message
        });
    }
}



async markOldAbsentAppointments(req, res) {
    try {
        const now = new Date();

        const appointmentsToCancel = await appointment.aggregate([
            {
                $match: {
                    date: { $lt: now },
                    status: 'confirmed'
                }
            }
        ]);

        const updates = appointmentsToCancel.map(async (appoint) => {
            await appointment.findByIdAndUpdate(appoint._id, { status: 'cancelled' });
        });

        await Promise.all(updates);

        res.status(200).json({
            Message: "Old confirmed appointments marked as cancelled",
            Count: appointmentsToCancel.length
        });
    } catch (error) {
        res.status(500).json({
            Message: "Error occurred while cancelling old appointments",
            Error: error.message
        });
    }
}



  async Doctor_userApproved(req, res) {
    try {

    }
    catch (error) {
      removefile(profilePath);
      res.status(500).json({
        Message: "Error ocucured....",
        Error: error.message
      })
    }
  }
}

module.exports = new AdminController();