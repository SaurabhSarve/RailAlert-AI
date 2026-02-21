function calculateDeparturePlan({
  departureTime,
  travelMinutes,
  trafficMultiplier = 1,
  bufferMinutes = 20
}) {
  const departureTs = new Date(departureTime).getTime();
  if (Number.isNaN(departureTs)) {
    throw new Error('Invalid departureTime provided');
  }

  const effectiveTravelMinutes = Math.ceil(travelMinutes * Math.max(1, trafficMultiplier));
  const totalLeadMinutes = effectiveTravelMinutes + bufferMinutes;

  const recommendedLeaveAtTs = departureTs - totalLeadMinutes * 60 * 1000;
  const now = Date.now();

  return {
    departureTime: new Date(departureTs).toISOString(),
    effectiveTravelMinutes,
    bufferMinutes,
    totalLeadMinutes,
    recommendedLeaveAt: new Date(recommendedLeaveAtTs).toISOString(),
    minutesLeftToLeave: Math.floor((recommendedLeaveAtTs - now) / 60000),
    canCatchTrain: recommendedLeaveAtTs > now
  };
}

module.exports = { calculateDeparturePlan };
