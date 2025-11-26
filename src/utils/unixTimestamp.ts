import moment from "moment";
import 'moment-timezone';
export function dateTimeToTimestamp(dateString: string, timeString: string | null, timezone: string) {  
  const localDateTime = `${dateString} ${timeString}`;    
  const utcMoment = moment.tz(localDateTime, "YYYY-MM-DD HH:mm:ss", timezone);  
  // const unixTimestamp = utcMoment.utc().unix();
  const unixTimestamp = utcMoment.unix();
  return unixTimestamp;
}

export function backFromUnix(unixTimestamp: number, timezone: string) {
  unixTimestamp = Number(unixTimestamp)
  const utcDateTime = moment.utc(unixTimestamp); // No need to multiply by 1000
  const convertedDateTime = utcDateTime.tz(timezone); // Convert to specified timezone
  return convertedDateTime.format('DD MMM YYYY HH:mm:ss');
}