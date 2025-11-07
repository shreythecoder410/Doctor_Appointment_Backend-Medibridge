require("dotenv").config();
const express = require("express");
const dbConnection = require("./App/Config/dbConnection")
const flash = require("connect-flash");
const session = require("express-session");
const cookie = require("cookie-parser");
const path = require("path");

const app = express();

//Database connection 
dbConnection()


// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookie());
app.use(express.static('public'));
app.use('/uploads',express.static(path.join(__dirname, 'uploads')));


// View Engine
app.set("view engine", "ejs");
app.set("views", "views");
// app.set("views", path.join(__dirname, "views/patientviews"));
app.set("views", path.join(__dirname, "views"));

// Flash and session setup
const setupflash = require("./App/Middleware/flashSetup");
setupflash(app);


// Routers

//Token generate route......
const authRouter = require("./App/Router/AdminEjsRouter"); 
app.use("/auth", authRouter); 


//Api Route.....
const DoctorRouter = require("./App/Router/Doctor_Router");
app.use('/api/doctor', DoctorRouter);

const AdminSetupRouter = require('./App/Router/AdminSetupRoute')
app.use("/api/admin/setup",AdminSetupRouter)

const AdminRouter = require("./App/Router/AdminRouter");
app.use('/api/admin', AdminRouter);

const PatientRouter = require("./App/Router/PatientRouter");
app.use('/api/patient', PatientRouter);


//Ejs Router...........
const EjsPatientRouter = require("./App/Router/PatientEjsRouter");
app.use('/patient', EjsPatientRouter);

const EjsDoctorRouter = require("./App/Router/DoctorEjsRouter");
app.use('/doctor',EjsDoctorRouter);

const EjsAdminRouter = require("./App/Router/AdminEjsRouter");
app.use('/admin',EjsAdminRouter );

app.get('/', (req, res) => {
  res.render("patient/index");
});

// Start Server

const port = 3002;
app.listen(port, () => {
  console.log(`server running port http://localhost:${port}`);
});
