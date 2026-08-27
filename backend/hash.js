const bcrypt = require('bcrypt');

const hash = bcrypt.hashSync('Master@123', 10);
console.log(hash);
