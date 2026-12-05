//src/models/trains.js. 
import train from "./schemas/trains.js";

export async function getTrainById(id) {
  return train.findOne({ id }).lean();
}

export async function getAllTrains() {
  return train.find({}).lean();
}

export async function getPaginatedTrains(page, limit) {
  const skip = (page - 1) * limit;

  const trains = await train
    .find({})
    .sort({ name: 1, id: 1 })
    .skip(skip)
    .limit(limit)
    .lean();

  const totalItems = await train.countDocuments({});

  return { trains, totalItems };
}