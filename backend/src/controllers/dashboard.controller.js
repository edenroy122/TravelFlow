const User = require('../models/user.model');
const Center = require('../models/costCenter.model');
const Trip = require('../models/travelRequest.model');
const Booking = require('../models/travelBooking.model');
const managerScope = require('../utils/managerScope');
const { loadCompanyFinance, centerTotals } = require('../utils/companyFinance');
const { today, money, respondError } = require('../utils/validation');
const approved = { status:'Approved', managerStatus:'Approved', financeStatus:'Approved' };
const recent = filter => Trip.find(filter).populate('requestedBy','name email department').populate('reportingManager','name')
    .populate('financeOwner','name status').populate('costCenter','code name').sort({createdAt:-1}).limit(5);
const upcomingTripsFor = filter => Trip.find({...filter,...approved,startDate:{$gte:new Date(today())}})
    .select('purpose source destination startDate endDate requestedBy status managerStatus financeStatus')
    .populate('requestedBy','name department').sort({startDate:1,_id:1}).limit(5);

const getDashboardData = async (req,res) => {
    try {
        const user=req.user, company={billingType:'Company'}, day=new Date(today());
        if(user.role==='Employee') {
            const filter={...company,requestedBy:user._id};
            const ids=await Trip.find(filter).distinct('_id');
            const [total,pending,approvedCount,bookings,upcoming,requests,travel]=await Promise.all([
                Trip.countDocuments(filter),Trip.countDocuments({...filter,status:'Pending'}),Trip.countDocuments({...filter,...approved}),
                Booking.countDocuments({travelRequest:{$in:ids},status:'Confirmed'}),Trip.countDocuments({...filter,...approved,startDate:{$gte:day}}),recent(filter),upcomingTripsFor(filter)
            ]);
            return res.json({role:user.role,kpis:{myTotalRequests:total,pendingRequests:pending,approvedRequests:approvedCount,myBookings:bookings,upcomingTrips:upcoming},recentRequests:requests,upcomingTravel:travel});
        }
        if(user.role==='Manager') {
            const filter={...company,...await managerScope(user._id)};
            const pending={...filter,status:'Pending',managerStatus:'Pending',reportingManager:user._id};
            const [total,count,accepted,rejected,upcoming,requests,travel]=await Promise.all([
                Trip.countDocuments(filter),Trip.countDocuments(pending),Trip.countDocuments({...filter,managerStatus:'Approved'}),
                Trip.countDocuments({...filter,managerStatus:'Rejected'}),Trip.countDocuments({...filter,...approved,startDate:{$gte:day}}),recent(pending),upcomingTripsFor(filter)
            ]);
            return res.json({role:user.role,kpis:{totalTeamRequests:total,pendingApprovals:count,approvedRequests:accepted,rejectedRequests:rejected,upcomingTeamTrips:upcoming},awaitingReview:requests,upcomingTravel:travel});
        }
        const data=await loadCompanyFinance();
        const centers=await Center.find().lean();
        if(user.role==='Finance') {
            const filter={...company,status:'Pending',managerStatus:'Approved',financeStatus:'Pending'};
            const [pending,requests,travel]=await Promise.all([Trip.countDocuments(filter),recent(filter),upcomingTripsFor(company)]);
            return res.json({role:user.role,kpis:{pendingFinanceApprovals:pending,approvedRequestsAwaitingBooking:data.queue.filter(t=>t.missingBookings.length).length,
                confirmedBookings:data.bookings.filter(b=>b.status==='Confirmed').length,totalCompanyTravelSpending:data.totalSpending,
                availableTravelBudget:money(centers.reduce((sum,c)=>sum+c.availableBudget,0))},pendingApprovalsList:requests,upcomingTravel:travel});
        }
        if(user.role==='Admin') {
            const [totalUsers,requests,requestsByStatus,requestsByDepartment,travel]=await Promise.all([
                User.countDocuments({deletedAt:null}),recent(company),Trip.aggregate([{$match:company},{$group:{_id:'$status',count:{$sum:1}}}]),
                Trip.aggregate([{$match:company},{$lookup:{from:'users',localField:'requestedBy',foreignField:'_id',as:'employee'}},{$unwind:'$employee'},{$group:{_id:'$employee.department',count:{$sum:1},estimatedCost:{$sum:'$estimatedCost'}}}]),upcomingTripsFor(company)
            ]);
            return res.json({role:user.role,kpis:{totalUsers,totalTravelRequests:data.trips.length,approvedTravelRequests:data.trips.filter(t=>t.status==='Approved').length,
                totalTravelBudget:money(centers.reduce((sum,c)=>sum+c.totalBudget,0)),totalTravelSpending:data.totalSpending},
                charts:{budgetUsage:centers.map(c=>({code:c.code,name:c.name,totalBudget:c.totalBudget,availableBudget:c.availableBudget,usedBudget:money(c.totalBudget-c.availableBudget)})),requestsByStatus,requestsByDepartment},recentRequests:requests,upcomingTravel:travel});
        }
        res.status(403).json({message:'Unsupported role'});
    } catch(error) { respondError(res,error); }
};
const getReports = async (req,res) => {
    try {
        const filter={billingType:'Company',...(req.user.role==='Manager'?await managerScope(req.user._id):{})};
        const [travelByStatus,travelByType]=await Promise.all([
            Trip.aggregate([{$match:filter},{$group:{_id:'$status',count:{$sum:1},totalEstimated:{$sum:'$estimatedCost'},totalReserved:{$sum:'$reservedAmount'}}}]),
            Trip.aggregate([{$match:filter},{$group:{_id:'$travelType',count:{$sum:1},totalEstimated:{$sum:'$estimatedCost'}}}])
        ]);
        if(req.user.role==='Manager') return res.json({travelByStatus,travelByType,costCenterUtilization:[],expensesByCategory:[]});
        const data=await loadCompanyFinance(); const centers=await Center.find().lean();
        res.json({travelByStatus,travelByType,costCenterUtilization:centers.map(c=>({...c,...centerTotals(c,data)})),expensesByCategory:data.spendingByCategory});
    } catch(error) { respondError(res,error); }
};
module.exports={getDashboardData,getReports};
