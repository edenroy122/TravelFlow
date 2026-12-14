
const mongoose = require("mongoose");

const TravelRequest = require("../models/travelRequest.model");
const userModel = require("../models/user.model");
const costCenterModel = require("../models/costCenter.model");
const travelPolicyModel = require("../models/policyTier.model");
const { logAudit } = require("../utils/auditLogger");
const { authorizedCenter, money } = require('../utils/validation');
const managerScope = require('../utils/managerScope');
const { notify, notifyFinance } = require('../utils/notifications');
const { assertFinanceOwner } = require('../utils/financeOwnership');
const { travelCategories, flightTimes } = require('../utils/travelOptions');

// =====================================
// COMMON FUNCTIONS
// =====================================

const errorResponse = (res, err) => {
    if (err.name === 'ValidationError' || err.name === 'CastError') err.status = 400;

    return res.status(err.status || 500).json({
        message: err.status
            ? err.message
            : "Something Went Wrong"
    });
};

const makeError = (message, status = 400) => {
    const err = new Error(message);
    err.status = status;
    return err;
};

// Check current date in India
const getToday = () => {
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
    }).formatToParts(new Date());

    const value = (type) =>
        parts.find(p => p.type === type).value;

    return `${value("year")}-${value("month")}-${value("day")}`;
};

// Validate date
const validDate = (value) => {
    if (
        typeof value !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value)
    ) {
        return false;
    }

    const date = new Date(value + "T00:00:00Z");

    return !isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value;
};

// Validate and calculate trip details
const validateTravel = async (data, employee, costCenter, previous = null) => {

    const {
        travelType,
        source,
        destination,
        startDate,
        endDate,
        purpose,
        flightClass: requestedFlightClass,
        flightEstimate,
        hotelNightlyRate,
        dailyPerDiem,
        billingType = 'Company'
    } = data;

    // Required fields
    if (
        !travelType ||
        !source ||
        !destination ||
        !startDate ||
        !endDate ||
        !purpose ||
        flightEstimate === undefined ||
        hotelNightlyRate === undefined ||
        dailyPerDiem === undefined ||
        !billingType
    ) {
        throw makeError("All Required Fields Are Required");
    }

    // Travel type
    if (!["Domestic", "International"].includes(travelType)) {
        throw makeError("Invalid Travel Type");
    }
    if (data.travelCategory !== undefined && !travelCategories.includes(data.travelCategory)) throw makeError('Select a valid travel category');
    if (data.preferredFlightTime && !flightTimes.includes(data.preferredFlightTime) && data.preferredFlightTime !== previous?.preferredFlightTime) throw makeError('Select a valid preferred flight time');

    // Billing type
    if (billingType !== 'Company') {
        throw makeError('New travel requests must be Company Paid. Historical Employee Paid requests cannot be converted.');
    }

    // Flight class
    const flightClasses = [
        "Economy",
        "Premium Economy",
        "Business"
    ];

    if (requestedFlightClass !== undefined && !flightClasses.includes(requestedFlightClass)) {
        throw makeError("Invalid Flight Class");
    }

    // Source and destination
    if (
        typeof source !== "string" ||
        typeof destination !== "string" ||
        !/^[A-Za-z]{3}$/.test(source.trim()) ||
        !/^[A-Za-z]{3}$/.test(destination.trim())
    ) {
        throw makeError("Enter Valid Airport Codes");
    }

    if (
        source.trim().toUpperCase() ===
        destination.trim().toUpperCase()
    ) {
        throw makeError("Source and Destination Cannot Be Same");
    }

    // Dates
    if (!validDate(startDate) || !validDate(endDate)) {
        throw makeError("Invalid Dates. Use YYYY-MM-DD");
    }

    if (startDate < getToday()) {
        throw makeError("Start Date Cannot Be In The Past");
    }

    if (endDate < startDate) {
        throw makeError("End Date Cannot Be Before Start Date");
    }

    const start = new Date(startDate + "T00:00:00Z");
    const end = new Date(endDate + "T00:00:00Z");

    const durationNights =
        (end - start) / (1000 * 60 * 60 * 24);

    const durationDays = durationNights + 1;

    // Validate expenses
    const amounts = [
        flightEstimate,
        hotelNightlyRate,
        dailyPerDiem
    ];

    for (const amount of amounts) {
        if (
            amount === null ||
            amount === "" ||
            typeof amount !== "number" ||
            !Number.isFinite(amount) ||
            amount < 0
        ) {
            throw makeError("Invalid Travel Expense Amount");
        }
    }

    // Calculate estimated cost
    const estimatedCost = money(
        flightEstimate +
        hotelNightlyRate * Math.max(1, durationNights) +
        dailyPerDiem * durationDays);
    const flightSegmentsExpected = flightEstimate > 0 ? data.flightSegmentsExpected ?? 1 : 0;
    if (!Number.isInteger(flightSegmentsExpected) || flightSegmentsExpected < (flightEstimate > 0 ? 1 : 0) || flightSegmentsExpected > 20) throw makeError('Specify between 1 and 20 required flight segments when airfare is estimated');

    if (!Number.isFinite(estimatedCost)) {
        throw makeError("Invalid Estimated Cost");
    }

    // Employee policy
    const policy = await travelPolicyModel.findOne({
        tier: employee.policyTier,
        status: "Active"
    });

    if (!policy) {
        throw makeError("Active Travel Policy Not Found", 404);
    }

    const flightClass = requestedFlightClass ?? policy.flightClass;

    // Check flight class
    if (
        flightClasses.indexOf(flightClass) >
        flightClasses.indexOf(policy.flightClass)
    ) {
        throw makeError("Flight Class Exceeds Policy Limit");
    }

    // Check flight amount
    if (flightEstimate > policy.maxFlightAmount) {
        throw makeError("Flight Amount Exceeds Policy Limit");
    }

    // Check hotel amount
    if (hotelNightlyRate > policy.maxHotelPerNight) {
        throw makeError("Hotel Amount Exceeds Policy Limit");
    }

    // Check food amount
    if (dailyPerDiem > policy.maxFoodPerDay) {
        throw makeError("Food Amount Exceeds Policy Limit");
    }

    // Check Department Cost Center budget
    if (estimatedCost > money(costCenter.availableBudget)) {
        throw makeError("Insufficient Department Cost Center Budget");
    }

    return {
        travelType,
        travelCategory: data.travelCategory,
        source: source.trim().toUpperCase(),
        destination: destination.trim().toUpperCase(),
        startDate: start,
        endDate: end,
        durationDays,
        durationNights,
        purpose,
        flightClass,
        flightEstimate,
        hotelNightlyRate,
        dailyPerDiem,
        estimatedCost,
        flightSegmentsExpected,
        billingType,

        projectCode: data.projectCode || "",
        flightSeatPreference: data.flightSeatPreference || "",
        preferredFlightTime: data.preferredFlightTime || "",
        preferredHotelChain: data.preferredHotelChain || ""
    };
};

// =====================================
// 1. CREATE TRAVEL REQUEST
// =====================================

const createTravelRequest = async (req, res) => {
    try {
        if (!travelCategories.includes(req.body.travelCategory)) return res.status(400).json({ message: 'Travel category is required', errors: { travelCategory: 'Select a travel category.' } });
        const { manager_id, costCenter_id } = req.params;
        const employee_id = req.user.id;

        // Validate IDs
        if (
            !mongoose.isValidObjectId(employee_id) ||
            !mongoose.isValidObjectId(manager_id) ||
            !mongoose.isValidObjectId(costCenter_id)
        ) {
            return res.status(400).json({
                message: "Invalid Employee, Manager or Department Cost Center ID"
            });
        }

        // Verify Employee
        const employee = await userModel.findOne({
            _id: employee_id,
            role: "Employee",
            status: "Active"
        });

        if (!employee) {
            return res.status(403).json({
                message: "Invalid or Inactive Employee"
            });
        }

        // Verify Manager
        const manager = await userModel.findOne({
            _id: manager_id,
            role: "Manager",
            status: "Active"
        });

        if (!manager) {
            return res.status(404).json({
                message: "Manager Not Found or Inactive"
            });
        }

        // Check Manager assignment
        if (
            !employee.reportingManager ||
            employee.reportingManager.toString() !==
                manager._id.toString()
        ) {
            return res.status(403).json({
                message: "Manager Is Not Assigned To This Employee"
            });
        }

        // Verify Department Cost Center
        const costCenter = await costCenterModel.findOne({
            _id: costCenter_id,
            status: "Active"
        });

        if (!costCenter) {
            return res.status(404).json({
                message: "Active Department Cost Center Not Found"
            });
        }

        if (!authorizedCenter(costCenter, employee)) return res.status(403).json({ message: 'Department Cost Center is not authorized for this employee' });
        // Validate travel and expenses
        const travelData = await validateTravel(
            req.body,
            employee,
            costCenter
        );

        // Save the request and its Manager notification together.
        const travelRequest = await mongoose.connection.transaction(async session => {
            const [created] = await TravelRequest.create([{
                requestedBy: employee._id,
                reportingManager: manager._id,
                costCenter: costCenter._id,
                policyTier: employee.policyTier,
                ...travelData,
                status: "Pending",
                managerStatus: "Pending",
                financeStatus: "Pending",
                reservedAmount: 0
            }], { session });
            await notify(manager._id, 'Travel request awaiting approval', employee.name + ' submitted a travel request for your review.', '/requests/' + created._id, session);
            return created;
        });

        return res.status(201).json({
            message: "Travel Request Created Successfully",
            travelRequest
        });

    } catch (err) {
        return errorResponse(res, err);
    }
};

// =====================================
// 2. GET ALL TRAVEL REQUESTS
// Admin only
// =====================================

const getAllTravelRequests = async (req, res) => {
    try {
        const travelRequests = await TravelRequest.find()
            .populate("requestedBy", "name email department")
            .populate("reportingManager", "name email")
            .populate("financeOwner", "name status")
            .populate("costCenter", "code name")
            .populate("financeReviewedBy", "name email")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            message: "Travel Requests Fetched Successfully",
            count: travelRequests.length,
            travelRequests
        });

    } catch (err) {
        return errorResponse(res, err);
    }
};

// =====================================
// 3. GET INDIVIDUAL TRAVEL REQUEST
// =====================================

const getIndividualTravelRequest = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid Travel Request ID"
            });
        }

        const currentUser = await userModel.findById(req.user.id);

        if (!currentUser || currentUser.status !== "Active") {
            return res.status(403).json({
                message: "Invalid or Inactive User"
            });
        }

        const travelRequest = await TravelRequest.findById(id)
            .populate("requestedBy", "name email department")
            .populate("reportingManager", "name email")
            .populate("financeOwner", "name status")
            .populate("costCenter", "code name availableBudget")
            .populate("financeReviewedBy", "name email");

        if (!travelRequest) {
            return res.status(404).json({
                message: "Travel Request Not Found"
            });
        }

        const employeeId = travelRequest.requestedBy?._id?.toString();
        const managerId = travelRequest.reportingManager?._id?.toString();
        const userId = currentUser._id.toString();
        const assignedEmployee = currentUser.role === 'Manager' && await userModel.exists({ _id: employeeId, role: 'Employee', reportingManager: userId });

        const allowed =
            currentUser.role === "Admin" ||
            (currentUser.role === "Employee" &&
                employeeId === userId) ||
            (currentUser.role === "Manager" &&
                Boolean(assignedEmployee)) ||
            (currentUser.role === "Finance" &&
                travelRequest.managerStatus === "Approved");

        if (!allowed) {
            return res.status(403).json({
                message: "Access Denied"
            });
        }

        return res.status(200).json({
            travelRequest
        });

    } catch (err) {
        return errorResponse(res, err);
    }
};

// =====================================
// 4. GET MY TRAVEL REQUESTS
// Employee only
// =====================================

const getMyTravelRequests = async (req, res) => {
    try {
        const travelRequests = await TravelRequest.find({
            requestedBy: req.user.id
        })
            .populate("reportingManager", "name email")
            .populate("financeOwner", "name status")
            .populate("costCenter", "code name")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            message: "My Travel Requests Fetched Successfully",
            count: travelRequests.length,
            travelRequests
        });

    } catch (err) {
        return errorResponse(res, err);
    }
};

// =====================================
// 5. GET TEAM TRAVEL REQUESTS
// Manager only
// =====================================

const getTeamTravelRequests = async (req, res) => {
    try {
        const travelRequests = await TravelRequest.find(await managerScope(req.user.id))
            .populate("requestedBy", "name email department")
            .populate("financeOwner", "name status")
            .populate("costCenter", "code name")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            message: "Team Travel Requests Fetched Successfully",
            count: travelRequests.length,
            travelRequests
        });

    } catch (err) {
        return errorResponse(res, err);
    }
};

// =====================================
// 6. UPDATE TRAVEL REQUEST
// Employee only
// =====================================

const updateTravelRequest = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid Travel Request ID"
            });
        }

        const travelRequest = await TravelRequest.findOne({
            _id: id,
            requestedBy: req.user.id,
            billingType: 'Company',
            status: "Pending",
            managerStatus: "Pending",
            financeStatus: "Pending"
        });

        if (!travelRequest) {
            return res.status(404).json({
                message: "Pending Travel Request Not Found"
            });
        }

        const employee = await userModel.findOne({
            _id: req.user.id,
            role: "Employee",
            status: "Active"
        });

        if (!employee) {
            return res.status(403).json({
                message: "Invalid Employee"
            });
        }

        const costCenter = await costCenterModel.findOne({
            _id: travelRequest.costCenter,
            status: "Active"
        });

        if (!costCenter) {
            return res.status(400).json({
                message: "Department Cost Center Is Inactive"
            });
        }

        // Existing details + new details
        const currentData = {
            projectCode: travelRequest.projectCode,
            travelCategory: travelRequest.travelCategory,
            travelType: travelRequest.travelType,
            source: travelRequest.source,
            destination: travelRequest.destination,
            startDate: travelRequest.startDate
                .toISOString().slice(0, 10),
            endDate: travelRequest.endDate
                .toISOString().slice(0, 10),
            purpose: travelRequest.purpose,
            flightClass: travelRequest.flightClass,
            flightSeatPreference: travelRequest.flightSeatPreference,
            preferredFlightTime: travelRequest.preferredFlightTime,
            preferredHotelChain: travelRequest.preferredHotelChain,
            flightEstimate: travelRequest.flightEstimate,
            hotelNightlyRate: travelRequest.hotelNightlyRate,
            dailyPerDiem: travelRequest.dailyPerDiem,
            billingType: travelRequest.billingType,
            flightSegmentsExpected: travelRequest.flightSegmentsExpected
        };

        // Only allow travel detail fields to change
        for (const field of Object.keys(currentData)) {
            if (req.body[field] !== undefined) {
                currentData[field] = req.body[field];
            }
        }

        if (!authorizedCenter(costCenter, employee)) return res.status(403).json({ message: 'Department Cost Center is not authorized for this employee' });
        const updatedData = await validateTravel(
            currentData,
            employee,
            costCenter,
            travelRequest
        );
        // Conditional update prevents editing reviewed requests
        const updatedRequest = await TravelRequest.findOneAndUpdate(
            {
                _id: id,
                requestedBy: req.user.id,
                status: "Pending",
                managerStatus: "Pending",
                financeStatus: "Pending"
            },
            { $set: updatedData },
            { returnDocument: 'after', runValidators: true }
        );

        if (!updatedRequest) {
            return res.status(409).json({
                message: "Request Has Already Been Reviewed"
            });
        }

        return res.status(200).json({
            message: "Travel Request Updated Successfully",
            travelRequest: updatedRequest
        });

    } catch (err) {
        return errorResponse(res, err);
    }
};

// =====================================
// 7. CANCEL TRAVEL REQUEST
// Employee only
// =====================================

const cancelTravelRequest = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid Travel Request ID"
            });
        }

        const travelRequest = await TravelRequest.findOneAndUpdate(
            {
                _id: id,
                requestedBy: req.user.id,
                billingType: 'Company',
                status: "Pending",
                managerStatus: "Pending",
                financeStatus: "Pending",
                reservedAmount: 0
            },
            {
                $set: {
                    status: "Cancelled"
                }
            },
            { returnDocument: 'after' }
        );

        if (!travelRequest) {
            return res.status(400).json({
                message: "Only Unreviewed Pending Requests Can Be Cancelled"
            });
        }

        return res.status(200).json({
            message: "Travel Request Cancelled Successfully",
            travelRequest
        });

    } catch (err) {
        return errorResponse(res, err);
    }
};

// =====================================
// 8. REVIEW TRAVEL REQUEST
// Manager / Finance
// =====================================

const reviewTravelRequest = async (req, res) => {
    try {
        const { id } = req.params;
        const { action, remarks } = req.body;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid Travel Request ID"
            });
        }

        if (!["Approve", "Reject"].includes(action)) {
            return res.status(400).json({
                message: "Action Must Be Approve or Reject"
            });
        }

        if (remarks !== undefined && typeof remarks !== "string") {
            return res.status(400).json({
                message: "Remarks Must Be Text"
            });
        }

        if (action === 'Reject' && !remarks?.trim()) {
            return res.status(400).json({ message: 'Rejection remarks are required', errors: { remarks: 'Explain why the travel request is rejected.' } });
        }

        const existingRequest = await TravelRequest.findById(id).select('billingType financeOwner');
        if (existingRequest && existingRequest.billingType !== 'Company') return res.status(409).json({ message: 'Historical Employee Paid requests are read-only.' });

        const user = await userModel.findOne({
            _id: req.user.id,
            status: "Active"
        });

        if (!user || !["Manager", "Finance"].includes(user.role)) {
            return res.status(403).json({
                message: "Access Denied"
            });
        }

        const reviewedStatus =
            action === "Approve" ? "Approved" : "Rejected";

        // ---------------------------------
        // MANAGER REVIEW
        // ---------------------------------

        if (user.role === "Manager") {
            const scope = await managerScope(user._id);

            const updates = {
                managerStatus: reviewedStatus,
                managerRemarks: remarks || "",
                managerReviewedAt: new Date()
            };

            if (action === "Reject") {
                updates.status = "Rejected";
            }

            const travelRequest = await TravelRequest.findOneAndUpdate(
                {
                    _id: id,
                    reportingManager: user._id,
                    requestedBy: scope.requestedBy,
                    status: "Pending",
                    managerStatus: "Pending",
                    financeStatus: "Pending"
                },
                { $set: updates },
                { returnDocument: 'after', runValidators: true }
            );

            if (!travelRequest) {
                return res.status(400).json({
                    message: "Request Not Assigned or Already Reviewed"
                });
            }

            await logAudit({ actor: user._id, action: 'TRAVEL_REQUEST_MANAGER_' + reviewedStatus.toUpperCase(),
                entityType: 'TravelRequest', entityId: travelRequest._id, details: { remarks: remarks || '' }, req });
            await notify(travelRequest.requestedBy, 'Manager ' + reviewedStatus.toLowerCase() + ' your request', remarks || 'Your travel request has been reviewed.', '/requests/' + travelRequest._id);
            if (action === 'Approve') await notifyFinance('Travel approval needed', 'A manager-approved travel request is awaiting Finance review.', '/requests');

            return res.status(200).json({
                message: `Manager ${reviewedStatus} Successfully`,
                travelRequest
            });
        }

        if (existingRequest) assertFinanceOwner(existingRequest, user);

        // ---------------------------------
        // FINANCE REJECTION
        // ---------------------------------

        if (action === "Reject") {
            let travelRequest;
            const rejectionSession = await mongoose.startSession();
            try { await rejectionSession.withTransaction(async () => {
            travelRequest = await TravelRequest.findOneAndUpdate(
                {
                    _id: id,
                    financeOwner: user._id,
                    status: "Pending",
                    managerStatus: "Approved",
                    financeStatus: "Pending"
                },
                {
                    $set: {
                        financeStatus: "Rejected",
                        financeReviewedBy: user._id,
                        financeRemarks: remarks || "",
                        financeReviewedAt: new Date(),
                        status: "Rejected"
                    }
                },
                { returnDocument: 'after', runValidators: true, session: rejectionSession }
            );

            if (!travelRequest) throw makeError('Request changed or is assigned to another Finance user', 409);

            await logAudit({ actor: user._id, action: 'TRAVEL_REQUEST_FINANCE_REJECTED', entityType: 'TravelRequest',
                entityId: travelRequest._id, details: { remarks: remarks || '' }, req, session: rejectionSession });
            await notify(travelRequest.requestedBy, 'Finance rejected your request', remarks || 'Your travel request was rejected.', '/requests/' + travelRequest._id, rejectionSession);
            }); } finally { await rejectionSession.endSession(); }
            return res.status(200).json({
                message: "Finance Rejected Successfully",
                travelRequest
            });
        }

        // ---------------------------------
        // FINANCE APPROVAL
        // Budget reservation with transaction
        // ---------------------------------

        const session = await mongoose.startSession();

        let approvedRequest;

        try {
            await session.withTransaction(async () => {

                const request = await TravelRequest.findOne({
                    _id: id,
                    financeOwner: user._id,
                    status: "Pending",
                    managerStatus: "Approved",
                    financeStatus: "Pending",
                    reservedAmount: 0
                }).session(session);

                if (!request) {
                    throw makeError(
                        "Request Not Ready For Finance Approval",
                        409
                    );
                }

                const policy = await travelPolicyModel.findOne({
                    tier: request.policyTier,
                    status: "Active"
                }).session(session);

                if (!policy) {
                    throw makeError("Active Policy Not Found");
                }

                const employee = await userModel.findOne({ _id: request.requestedBy, status: 'Active' }).session(session);
                const center = await costCenterModel.findById(request.costCenter).session(session);
                if (!employee || !center || !authorizedCenter(center, employee)) {
                    throw makeError('Employee is inactive or Department Cost Center authorization has changed');
                }

                const flightClasses = [
                    "Economy",
                    "Premium Economy",
                    "Business"
                ];

                if (
                    flightClasses.indexOf(request.flightClass) < 0 ||
                    flightClasses.indexOf(request.flightClass) >
                        flightClasses.indexOf(policy.flightClass) ||
                    request.flightEstimate > policy.maxFlightAmount ||
                    request.hotelNightlyRate > policy.maxHotelPerNight ||
                    request.dailyPerDiem > policy.maxFoodPerDay
                ) {
                    throw makeError(
                        "Travel Request Exceeds Current Policy"
                    );
                }

                // Atomically reserve budget
                const costCenter = await costCenterModel.findOneAndUpdate(
                    {
                        _id: request.costCenter,
                        status: "Active",
                        availableBudget: {
                            $gte: request.estimatedCost
                        }
                    },
                    {
                        $inc: {
                            availableBudget: -request.estimatedCost
                        },
                        $push: {
                            budgetHistory: {
                                type: "Reservation",
                                amount: request.estimatedCost,
                                reason: `Reserved for Travel Request ${request._id} (${request.source} -> ${request.destination})`,
                                updatedBy: user._id
                            }
                        }
                    },
                    {
                        returnDocument: 'after',
                        session
                    }
                );

                if (!costCenter) {
                    throw makeError(
                        "Insufficient or Inactive Department Cost Center Budget"
                    );
                }
                costCenter.availableBudget = money(costCenter.availableBudget);
                await costCenter.save({ session });

                // Save Finance approval
                approvedRequest = await TravelRequest.findOneAndUpdate(
                    {
                        _id: request._id,
                        financeOwner: user._id,
                        status: "Pending",
                        managerStatus: "Approved",
                        financeStatus: "Pending"
                    },
                    {
                        $set: {
                            financeStatus: "Approved",
                            financeReviewedBy: user._id,
                            financeRemarks: remarks || "",
                            financeReviewedAt: new Date(),
                            status: "Approved",
                            originalAvailableBudget: center.availableBudget,
                            reservedAmount: request.estimatedCost
                        }
                    },
                    {
                        returnDocument: 'after',
                        runValidators: true,
                        session
                    }
                );

                if (!approvedRequest) {
                    throw makeError(
                        "Request Was Already Reviewed",
                        409
                    );
                }
                await logAudit({ actor: user._id, action: 'TRAVEL_REQUEST_FINANCE_APPROVED', entityType: 'TravelRequest',
                    entityId: approvedRequest._id, details: { reservedAmount: approvedRequest.reservedAmount }, req, session });
                await notify(approvedRequest.requestedBy, 'Travel request approved', 'Finance will arrange and pay for your travel bookings.', '/requests/' + approvedRequest._id, session);
                if (approvedRequest.billingType === 'Company') await notifyFinance('Company booking needed', 'An approved Company Paid request needs flight or hotel bookings.', '/bookings?view=queue', session);
            });

        } finally {
            await session.endSession();
        }



        return res.status(200).json({
            message: "Finance Approved Successfully",
            travelRequest: approvedRequest
        });

    } catch (err) {
        return errorResponse(res, err);
    }
};

// =====================================
// 9. GET PENDING FINANCE REQUESTS
// Finance only
// =====================================

const getPendingFinanceRequests = async (req, res) => {
    try {
        const travelRequests = await TravelRequest.find({
            status: "Pending",
            billingType: 'Company',
            managerStatus: "Approved",
            financeStatus: "Pending"
        })
            .populate("requestedBy", "name email department policyTier")
            .populate("reportingManager", "name email")
            .populate("financeOwner", "name status")
            .populate("costCenter", "code name availableBudget totalBudget")
            .sort({ managerReviewedAt: 1, createdAt: -1 });

        return res.status(200).json({
            message: "Pending Finance Requests Fetched Successfully",
            count: travelRequests.length,
            travelRequests
        });
    } catch (err) {
        return errorResponse(res, err);
    }
};

// =====================================
// 10. GET ALL FINANCE-ELIGIBLE REQUESTS
// Finance only
// =====================================

const getFinanceRequests = async (req, res) => {
    try {
        const travelRequests = await TravelRequest.find({
            managerStatus: "Approved"
        })
            .populate("requestedBy", "name email department policyTier")
            .populate("reportingManager", "name email")
            .populate("financeOwner", "name status")
            .populate("costCenter", "code name availableBudget totalBudget")
            .populate("financeReviewedBy", "name email")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            message: "Finance Travel Requests Fetched Successfully",
            count: travelRequests.length,
            travelRequests
        });
    } catch (err) {
        return errorResponse(res, err);
    }
};

// =====================================
// EXPORT ALL APIs
// =====================================

module.exports = {
    createTravelRequest,
    getAllTravelRequests,
    getIndividualTravelRequest,
    getMyTravelRequests,
    getTeamTravelRequests,
    updateTravelRequest,
    cancelTravelRequest,
    reviewTravelRequest,
    getPendingFinanceRequests,
    getFinanceRequests
};
