const DAY = 86400000;

// Same-day check-in/checkout is one day-use unit; overnight stays retain their night count.
const hotelUnits = booking => Math.max(1, (+new Date(booking.checkOutDate) - +new Date(booking.checkInDate)) / DAY);
const hotelOverlap = (a, b) => {
    const startA = +new Date(a.checkInDate), startB = +new Date(b.checkInDate);
    return startA < startB + hotelUnits(b) * DAY && startB < startA + hotelUnits(a) * DAY;
};

module.exports = { hotelUnits, hotelOverlap };
