const { calculateDeparturePlan } = require('../utils/calculateDeparture');

function buildDeparturePlan({ departureTime, travelMinutes, trafficMultiplier, bufferMinutes }) {
  return calculateDeparturePlan({
    departureTime,
    travelMinutes,
    trafficMultiplier,
    bufferMinutes
  });
}

module.exports = { buildDeparturePlan };
