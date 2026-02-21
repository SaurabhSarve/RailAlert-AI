const railwayClient = require('../config/railwayApi');

async function getLiveStatus(trainNumber) {
  if (!process.env.RAPIDAPI_KEY) {
    const err = new Error('RAPIDAPI_KEY is required for real live status data');
    err.status = 500;
    throw err;
  }

  const endpoint = process.env.RAPIDAPI_LIVE_STATUS_ENDPOINT || '/liveTrainStatus';

  try {
    const { data } = await railwayClient.get(endpoint, {
      params: {
        [process.env.RAPIDAPI_LIVE_STATUS_PARAM || 'trainNo']: trainNumber
      }
    });

    const body = data?.data || data || {};
    const delayMinutes = Number(
      body.delay_minutes || body.delayMinutes || body.current_delay || body.late_by || 0
    );
    const updatedDepartureTimeRaw =
      body.updated_departure_time ||
      body.updatedDepartureTime ||
      body.estimated_departure ||
      body.departure_time ||
      null;

    return {
      runningStatus: body.running_status || body.current_status || (delayMinutes > 0 ? 'Delayed' : 'On Time'),
      delayMinutes,
      updatedDepartureTime: updatedDepartureTimeRaw
        ? new Date(updatedDepartureTimeRaw).toISOString()
        : null
    };
  } catch (error) {
    if (error.response?.status === 404) {
      return {
        runningStatus: 'Status Unavailable',
        delayMinutes: 0,
        updatedDepartureTime: null
      };
    }
    if (error.status) throw error;
    const err = new Error('Live status provider unavailable');
    err.status = error.response?.status === 401 || error.response?.status === 403 ? 502 : 503;
    throw err;
  }
}

module.exports = { getLiveStatus };
