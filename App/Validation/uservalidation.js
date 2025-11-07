const joi = require("joi");
const validateuserform = joi.object({
    name:joi.string().max(3).required,
    email:joi.string().pattern(/^[^@]+@([a-z]+\.)+[a-z]{2,}$/, 'custom email domain').required(),
    phone:joi.string().pattern(/^[8976][0-9]{9}$/, 'valid phone number').required(),
    password:joi.string().required(),
    image:joi.string()
});
module.exports = validateuserform;