const mongoose = require('mongoose')



const DBcon =async () => {
    const con = await mongoose.connect(process.env.MONGO_URL)
    if (con) {
        console.log('Database connected successfully');
        
    } else {
        console.log('Database connection failed');
        
    }
    
}

module.exports=DBcon