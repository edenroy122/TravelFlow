export const departments = ['IT','HR','Finance','Sales','Marketing','Operations','Accounts','Other'];
export const tiers = ['Tier 1','Tier 2','Tier 3'];
export const flightClasses = ['Economy','Premium Economy','Business'];
export const travelCategories = ['Client Meeting','Project Work','Training','Conference','Internal Meeting','Other'];
export const flightSeatPreferences = ['Window','Aisle','Middle','No preference'];
export const preferredFlightTimes = ['Early Morning','Morning','Afternoon','Evening','Night','No preference'];
export const paymentMethods = ['Corporate Card','Central Billing','Other'];
export const categories = ['Flight','Hotel','Food','Local Transport','Other'];
export const tripLabel = trip => trip ? trip.source + ' → ' + trip.destination + (trip.projectCode ? ' · ' + trip.projectCode : '') : '—';
