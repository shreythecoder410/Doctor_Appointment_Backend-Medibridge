const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const useradmin = require("../Model/UserModel");
const doctor = require("../Model/DoctorModel")
const availability = require("../Model/Avaibility_Schema");
const appointment = require("../Model/appointment_Schema");
const nodemail = require("nodemailer");
const fs = require("fs");
const path = require("path")
const mongoose = require("mongoose")

const transporter = nodemail.createTransport({
  service: "gmail",
  port: process.env.EMAIL_PORT,
  secure: false,
  auth: {
    user: process.env.EMAIL,
    pass: process.env.PASSWORD
  }
})

class AdminEjsController {

  // Render Admin Login Page
  async loginform(req, res) {
    try {
      res.render("admin/login", {
        error: req.flash("error"),
        success: req.flash("success")
      });
    } catch (error) {
      res.status(500).json({
        Message: "Error occurred...",
        Error: error.message
      });
    }
  }

  // Admin Login Controller....................
  async login(req, res) {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        req.flash("error", "All fields are required");
        return res.redirect("/admin/login");
      }

      const admin = await useradmin.findOne({ email });

      if (!admin || admin.role !== "admin") {
        req.flash("error", "Unauthorized access");
        return res.redirect("/admin/login");
      }

      const isMatch = await bcrypt.compare(password, admin.password);
      if (!isMatch) {
        req.flash("error", "Invalid credentials");
        return res.redirect("/admin/login");
      }

      const payload = {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        Valid: "Admin session verified"
      };

      const accessToken = jwt.sign(payload, process.env.Admin_Secret_key, { expiresIn: "2h" });
      const refreshToken = jwt.sign({ _id: admin._id }, process.env.REFRESH_TOKEN_SECRET, { expiresIn: "7d" });

      // Set tokens in cookies
      res.cookie("token", accessToken, { httpOnly: true, maxAge: 15 * 60 * 1000 }); // 15 mins
      res.cookie("refreshToken", refreshToken, { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000 }); // 7 days

      req.flash("success", "Login successful");
      res.redirect("/admin/dashboard");

    } catch (err) {
      console.error(err);
      req.flash("error", "Login failed due to server error");
      res.redirect("/admin/login");
    }
  }


  async renderDashboard(req, res) {
    try {
      const todayDate = new Date().toISOString().split("T")[0];

      const [
        totalPatients,
        totalDoctors,
        todayAppointments,
        pendingAppointments,
        pendingDoctors,
        todayPatients,
        todayDoctors,
        activeUsers
      ] = await Promise.all([
        // Card counts
        useradmin.countDocuments({ role: "patient" }),
        doctor.countDocuments(),

        // Today's Appointments
        appointment.countDocuments({ date: todayDate }),

        // Pending appointment status
        appointment.countDocuments({ status: "pending" }),

        // Pending doctor approval
        doctor.find({ isverified: true, isapproved: false, isrejected: { $ne: true } })

          .select("name email phone city address specialization degree experience profileimage _id"),

        // Recent today registered patients
        useradmin.find({
          role: "patient",
          createdAt: { $gte: new Date(todayDate) }
        }).select("name email phone").limit(5).sort({ createdAt: -1 }),

        // Recent today registered doctors
        doctor.find({
          createdAt: { $gte: new Date(todayDate) }
        }).select("name email phone specialization").limit(5).sort({ createdAt: -1 }),


        useradmin.countDocuments({ isActive: true })
      ]);

      res.render("admin/dashboard", {
        totalPatients,
        totalDoctors,
        todayAppointments,
        pendingAppointments,
        pendingDoctors,
        todayPatients,
        todayDoctors,
        activeUsers,
        user: req.user,
        success: req.flash("success"),
        error: req.flash("error")
      });
    } catch (err) {
      console.error("Dashboard rendering error:", err);
      res.status(500).send("Internal Server Error");
    }
  }



  // Verify_doctor..................................
  async verify_doctor(req, res) {
    try {
      const { id } = req.params;

      const updatedDoctor = await doctor.findByIdAndUpdate(
        id,
        { isapproved: true },
        { new: true }
      );

      if (!updatedDoctor) {
        req.flash('error', 'Doctor not found');
        return res.redirect('/admin/dashboard');
      }

      // Send email notification to doctor
      await transporter.sendMail({
        from: process.env.EMAIL,
        to: updatedDoctor.email,
        subject: "Your Doctor Account Has Been Approved",
        html: `
        // <p>Dear Dr. ${updatedDoctor.name},</p>
        // <p>Your profile has been <strong>approved by the admin</strong>. You can now <a href="http://localhost:3002/doctor/login">log in</a> to your account.</p>
        // <p>Thank you,<br>Medibridge Team</p>

        <div style="max-width: 600px; margin: auto; border: 1px solid #e0f7fa; border-radius: 12px; font-family: 'Segoe UI', sans-serif; background-color: #f5faff; box-shadow: 0 4px 8px rgba(0,0,0,0.05); padding: 24px;">
  <div style="text-align: center; margin-bottom: 24px;">
    <h2 style="color: #00bcd4; margin-bottom: 8px;">Medibridge Appointment System</h2>
    <p style="color: #007c91; font-size: 16px;">Doctor Approval Notification</p>
  </div>

  <p style="font-size: 16px; color: #333;">Dear Dr. <strong><%= updatedDoctor.name %></strong>,</p>

  <p style="font-size: 15px; color: #555;">
    Congratulations! Your profile has been <strong style="color: green;">approved by the admin</strong>.
    You can now log in to your Medibridge doctor account using the link below:
  </p>

  <div style="text-align: center; margin: 20px 0;">
    <a href="http://localhost:3002/doctor/login"
       style="background-color: #00bcd4; color: white; text-decoration: none; padding: 12px 24px; border-radius: 8px; display: inline-block; font-weight: bold;">
      Log in to your Doctor Panel
    </a>
  </div>

  <p style="font-size: 15px; color: #666;">
    If you have any questions or need help, feel free to reply to this email.
  </p>

  <p style="margin-top: 24px; font-size: 14px; color: #888;">
    Thank you,<br>
    <strong style="color: #00bcd4;">Medibridge Team</strong>
  </p>
</div>

      `
      });

      req.flash('success', `Doctor ${updatedDoctor.name} has been approved successfully!`);
      res.redirect('/admin/dashboard');
    } catch (err) {
      console.error(err);
      req.flash('error', 'Doctor approval failed');
      res.redirect('/admin/dashboard');
    }
  }


  // Reject_doctor..................................
  async reject_doctor(req, res) {
    try {
      const { id } = req.params;

      const rejectedDoctor = await doctor.findByIdAndUpdate(
        id,
        { isapproved: false, isrejected: true },
        { new: true }
      );

      if (!rejectedDoctor) {
        req.flash('error', 'Doctor not found');
        return res.redirect('/admin/dashboard');
      }

      //  Send rejection email
      await transporter.sendMail({
        from: process.env.EMAIL,
        to: rejectedDoctor.email,
        subject: "Doctor Account Rejected",
        html: `
        <div style="max-width: 600px; margin: auto; border: 1px solid #ffcdd2; border-radius: 12px; font-family: 'Segoe UI', sans-serif; background-color: #fff0f0; box-shadow: 0 4px 8px rgba(0,0,0,0.05); padding: 24px;">
          <div style="text-align: center; margin-bottom: 24px;">
            <h2 style="color: #e53935; margin-bottom: 8px;">Medibridge
             Appointment System</h2>
            <p style="color: #b71c1c; font-size: 16px;">Doctor Rejection Notification</p>
          </div>

          <p style="font-size: 16px; color: #333;">Dear Dr. <strong>${rejectedDoctor.name}</strong>,</p>

          <p style="font-size: 15px; color: #555;">
            We regret to inform you that your registration on Medibridge
             has been <strong style="color: red;">rejected</strong> by the admin after review.
          </p>

          <p style="font-size: 15px; color: #666;">
            If you believe this was a mistake or want further clarification, feel free to contact our support team.
          </p>

          <p style="margin-top: 24px; font-size: 14px; color: #888;">
            Thank you,<br>
            <strong style="color: #e53935;">Medibridge
             Team</strong>
          </p>
        </div>
      `
      });

      req.flash('success', `Doctor ${rejectedDoctor.name} has been rejected.`);
      res.redirect('/admin/dashboard');
    } catch (err) {
      console.error(err);
      req.flash('error', 'Doctor rejection failed');
      res.redirect('/admin/dashboard');
    }
  }


  // Render Profile..................
  async renderAdminProfile(req, res) {
    try {
      const adminId = req.user.id || req.user._id;

      const admin = await useradmin.findById(adminId).select("-password");

      if (!admin || admin.role !== "admin") {
        req.flash("error", "Admin not found or unauthorized");
        return res.redirect("/admin/dashboard");
      }

      res.render("admin/profile", {
        user: req.user,
        admin,
        success: req.flash("success"),
        error: req.flash("error")
      });

    } catch (error) {
      console.error("Admin profile error:", error);
      req.flash("error", "Failed to load admin profile");
      res.redirect("/admin/dashboard");
    }
  }


  // Render Doctors..................................
  async renderDoctorsPage(req, res) {
    try {
      const doctors = await doctor.find().select("-password");
      res.render("admin/doctors", {
        title: "All Doctors",
        doctors,
        user: req.user
      });
    } catch (err) {
      console.error(err);
      res.status(500).send("Error loading doctors page");
    }
  }

  // Render Doctor by id..........................
  async renderDoctorById(req, res) {
    try {
      const id = req.params.id;
      const found = await doctor.findById(id).select("-password");
      if (!found) {
        return res.status(404).send("Doctor not found");
      }
      res.render("admin/doctor-view", {
        doctor: found,
        user: req.user
      });
    } catch (err) {
      console.error(err);
      res.status(500).send("Error loading doctor details");
    }
  }

  // Soft Delete Doctor............................
  async softDeleteDoctor(req, res) {
    try {
      const { id } = req.params;
      const doctors = await doctor.findByIdAndUpdate(
        id,
        { isDeleted: true },
        { new: true }
      );

      if (!doctors) {
        req.flash("error", "doctor not found");
        return res.redirect("/admin/doctors");
      }

      req.flash("success", `doctor ${doctors.email} soft deleted`);
      res.redirect("/admin/doctors");
    } catch (err) {
      console.error(err);
      req.flash("error", "Soft delete failed");
      res.redirect("/admin/doctors");
    }
  }


  // Hard Delete Doctor................................
  async hardDeleteDoctor(req, res) {
    try {
      const { id } = req.params;
      const found = await doctor.findById(id);
      if (!found) {
        req.flash("error", "Doctor not found");
        return res.redirect("/admin/doctors");
      }

      // Delete profile image if exists
      if (found.profileimage) {
        const imgPath = path.join(__dirname, "..", "uploads", "userimage", found.profileimage);
        if (fs.existsSync(imgPath)) fs.unlinkSync(imgPath);
      }

      await doctor.findByIdAndDelete(id);
      req.flash("success", "Doctor permanently deleted");
      res.redirect("/admin/doctors");
    } catch (err) {
      console.error(err);
      req.flash("error", "Hard delete failed");
      res.redirect("/admin/doctors");
    }
  }


  // Restore Doctor......................................
  async restoreDoctor(req, res) {
    try {
      const { id } = req.params;
      await doctor.findByIdAndUpdate(id, { isDeleted: false });
      req.flash("success", "Doctor restored successfully");
      res.redirect("/admin/doctors");
    } catch (err) {
      console.error(err);
      req.flash("error", "Restore failed");
      res.redirect("/admin/doctors");
    }
  }


  //Render Doctor Appoinment Controller......................

  async renderDoctorAppointments(req, res) {
    try {
      const doctorId = req.params.id;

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
          $match: {
            "availability.doctorId": new mongoose.Types.ObjectId(doctorId)
          }
        },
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
            patient: {
              name: "$patient.name",
              email: "$patient.email",
              phone: "$patient.phone"
            }
          }
        },
        {
          $group: {
            _id: "$status",
            appointments: {
              $push: {
                _id: "$_id",
                date: "$date",
                timeSlot: "$timeSlot",
                reason: "$reason",
                patient: "$patient"
              }
            }
          }
        }
      ]);

      const statusMap = {
        pending: [],
        confirmed: [],
        completed: [],
        cancelled: []
      };

      appointments.forEach(group => {
        statusMap[group._id] = group.appointments;
      });

      res.render("admin/doctor-appointments", {
        user: req.user,
        statusMap
      });

    } catch (error) {
      console.error(error);
      req.flash("error", "Failed to load doctor's appointments");
      res.redirect("/admin/doctors");
    }
  }

  // Render All Patients..................................
  async renderAllPatientsPage(req, res) {
    try {
      const patients = await useradmin.find({ role: "patient" }, "name email phone createdAt status image isDeleted");
      res.render("admin/patients", {
        user: req.user, // for sidebar info
        patients,
        fs
      });
    } catch (err) {
      console.error("Error loading patients:", err);
      res.status(500).send("Unable to load patient data");
    }
  }

  // Render Patient by Id...........................

  async renderPatientById(req, res) {
  try {
    const { id } = req.params;

    const patient = await useradmin.findOne({ _id: id, role: "patient" });

    if (!patient) {
      req.flash("error", "Patient not found");
      return res.redirect("/admin/patients");
    }

    const allAppointments = await appointment.aggregate([
      {
        $match: {
           patientId: new mongoose.Types.ObjectId(id)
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
        $project: {
          date: "$date",
          time: "$timeSlot",
          status: 1,
          isVerified: "$doctor.isverified",
          isApproved: "$doctor.isapproved",
          doctorName: "$doctor.name",
          specialization: "$doctor.specialization",
          email: "$doctor.email",
          phone: "$doctor.phone"
        }
      },
      {
        $sort: { date: -1 } // show most recent first
      }
    ]);
// console.log("Appointments for patient:", allAppointments);
// console.log("Patient ID:", id);


    res.render("admin/patient-view", {
      user: req.user,
      patient,
      upcomingAppointments: allAppointments 
    });

  } catch (err) {
    console.error(err);
    req.flash("error", "Failed to load patient details");
    res.redirect("/admin/patients");
  }
}


  // Soft Delete User.............................
  async softDeleteUser(req, res) {
    try {
      const { id } = req.params;
      const user = await useradmin.findByIdAndUpdate(
        id,
        { isDeleted: true },
        { new: true }
      );

      if (!user) {
        req.flash("error", "User not found");
        return res.redirect("/admin/patients");
      }

      req.flash("success", `User ${user.email} soft deleted`);
      res.redirect("/admin/patients");
    } catch (err) {
      console.error(err);
      req.flash("error", "Soft delete failed");
      res.redirect("/admin/patients");
    }
  }


  // Hard Delete User............................
  async hardDeleteUser(req, res) {
    try {
      const { id } = req.params;
      const user = await useradmin.findById(id);

      if (!user) {
        req.flash("error", "User not found");
        return res.redirect("/admin/patients");
      }

      // Delete image file if exists
      if (user.image) {
        const imagePath = path.join(__dirname, "..", "uploads", "userimage", user.image);
        if (fs.existsSync(imagePath)) {
          fs.unlinkSync(imagePath);
        }
      }

      await useradmin.findByIdAndDelete(id);

      req.flash("success", `User ${user.email} permanently deleted`);
      res.redirect("/admin/patients");
    } catch (err) {
      console.error(err);
      req.flash("error", "Hard delete failed");
      res.redirect("/admin/patients");
    }
  }

  // Restore User..............................
  async restoreUser(req, res) {
    try {
      const { id } = req.params;
      const user = await useradmin.findByIdAndUpdate(id, { isDeleted: false }, { new: true });

      if (!user) {
        req.flash("error", "User not found");
        return res.redirect("/admin/patients");
      }

      req.flash("success", `User ${user.email} restored successfully`);
      res.redirect("/admin/patients");
    } catch (err) {
      console.error(err);
      req.flash("error", "Restore failed");
      res.redirect("/admin/patients");
    }
  }



  // async renderAllAppointments(req, res) {
  //   try {
  //     const appointments = await appointment.aggregate([
  //       {
  //         $lookup: {
  //           from: "avaibilities",
  //           localField: "doctor_availableId",
  //           foreignField: "_id",
  //           as: "availability"
  //         }
  //       },
  //       { $unwind: "$availability" },
  //       {
  //         $lookup: {
  //           from: "doctors",
  //           localField: "availability.doctorId",
  //           foreignField: "_id",
  //           as: "doctor"
  //         }
  //       },
  //       { $unwind: "$doctor" },
  //       {
  //         $lookup: {
  //           from: "useradmins",
  //           localField: "patientId",
  //           foreignField: "_id",
  //           as: "patient"
  //         }
  //       },
  //       { $unwind: "$patient" },
  //       {
  //         $project: {
  //           _id: 1,
  //           date: "$date",
  //           timeSlot: "$timeSlot",
  //           reason: 1,
  //           status: 1,
  //           "doctor._id": 1,
  //           "doctor.name": 1,
  //           "doctor.email": 1,
  //           "doctor.specialization": 1,
  //           "patient._id": 1,
  //           "patient.name": 1,
  //           "patient.email": 1,
  //           "patient.phone": 1
  //         }
  //       },
  //       {
  //         $group: {
  //           _id: "$doctor._id",
  //           doctorName: { $first: "$doctor.name" },
  //           doctorEmail: { $first: "$doctor.email" },
  //           doctorSpecialty: { $first: "$doctor.specialization" },
  //           appointments: {
  //             $push: {
  //               _id: "$_id",
  //               date: "$date",
  //               timeSlot: "$timeSlot",
  //               reason: "$reason",
  //               status: "$status",
  //               patient: "$patient"
  //             }
  //           }
  //         }
  //       }
  //     ]);

  //     res.render("admin/all-appointments", {
  //       user: req.user,
  //       appointments
  //     });
  //   } catch (err) {
  //     console.error(err);
  //     req.flash("error", "Failed to load appointments");
  //     res.redirect("/admin/dashboard");
  //   }

  // }


  //  REnder All appointment................................
  async renderAllAppointments(req, res) {
    try {
      const { name, date, status } = req.query;

      // Build match conditions based on query
      const matchConditions = {};
      if (status) matchConditions.status = status;
      if (date) {
        const start = new Date(date);
        start.setHours(0, 0, 0, 0);
        const end = new Date(date);
        end.setHours(23, 59, 59, 999);
        matchConditions.date = { $gte: start, $lt: end };
      }

      const appointments = await appointment.aggregate([
        { $match: matchConditions },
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
          $match: name
            ? { "patient.name": { $regex: name, $options: "i" } }
            : {}
        },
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
        }
      ]);

      res.render("admin/all-appointments", {
        user: req.user,
        appointments,
        filters: { name, date, status }
      });

    } catch (err) {
      console.error(err);
      req.flash("error", "Failed to load appointments");
      res.redirect("/admin/dashboard");
    }
  }


  // REnder specific appoitment............................
  async renderAppointmentDetails(req, res) {
    try {
      const { id } = req.params;

      const appointmentDetails = await appointment.aggregate([
        { $match: { _id: new mongoose.Types.ObjectId(id) } },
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
            doctor: {
              name: "$doctor.name",
              email: "$doctor.email",
              specialty: "$doctor.specialization"
            },
            patient: {
              name: "$patient.name",
              email: "$patient.email",
              phone: "$patient.phone"
            }
          }
        }
      ]);

      if (!appointmentDetails.length) {
        req.flash("error", "Appointment not found");
        return res.redirect("/admin/appointments/all");
      }

      res.render("admin/appointment-details", {
        user: req.user,
        appointment: appointmentDetails[0]
      });

    } catch (error) {
      console.error(error);
      req.flash("error", "Failed to fetch appointment details");
      res.redirect("/admin/appointments/all");
    }
  }


  // Render todays appointment............................
  async renderTodaysAppointments(req, res) {
    try {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const end = new Date();
      end.setHours(23, 59, 59, 999);

      const appointments = await appointment.aggregate([
        {
          $match: {
            $expr: {
              $and: [
                { $eq: [{ $year: "$date" }, { $year: new Date() }] },
                { $eq: [{ $month: "$date" }, { $month: new Date() }] },
                { $eq: [{ $dayOfMonth: "$date" }, { $dayOfMonth: new Date() }] }
              ]
            }
          }
        }
        ,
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
            doctor: {
              name: "$doctor.name",
              email: "$doctor.email"
            },
            patient: {
              name: "$patient.name",
              email: "$patient.email"
            }
          }
        }
      ]);

      res.render("admin/todays-appointments", {
        user: req.user,
        appointments
      });

    } catch (error) {
      console.error(error);
      req.flash("error", "Failed to fetch today's appointments");
      res.redirect("/admin/dashboard");
    }
  }



  // ******************Doctor Available.................

  async renderDoctorAvailability(req, res) {
    try {
      const result = await availability.aggregate([
        {
          $lookup: {
            from: "doctors",
            localField: "doctorId",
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

      res.render("admin/doctor-availability", {
        availabilities: result,
        user: req.user,
        success: req.flash("success"),
        error: req.flash("error")
      });
    } catch (error) {
      console.error("Error fetching availability:", error);
      res.render("admin/doctor-availability", {
        availabilities: [],
        user: req.user,
        success: [],
        error: ["Something went wrong while loading availability"]
      });
    }
  }

  //Logout....................


  async logout(req, res) {
    try {
      res.clearCookie("token");
      res.clearCookie("refreshToken");

      req.flash("success", "Logged out successfully");
      res.redirect("/admin/login");
    } catch (error) {
      console.error("Logout Error:", error);
      req.flash("error", "Logout failed");
      res.redirect("/admin/dashboard");
    }
  }

}

module.exports = new AdminEjsController();