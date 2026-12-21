const bayRepo = require("./bay.repository");

const getAllBays = page => bayRepo.findAll(page);
const createBay = (name, description) => bayRepo.insertBay(name, description);

module.exports = {
  getAllBays,
  createBay,
};