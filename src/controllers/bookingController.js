const { prisma } = require('../config/database');
const { AppError } = require('../middleware/errorHandler');

/**
 * Get all bookings for current user
 * @route GET /api/bookings
 */
exports.getUserBookings = async (req, res, next) => {
  try {
    const bookings = await prisma.booking.findMany({
      where: {
        touristId: req.user.id
      },
      include: {
        experience: {
          select: {
            id: true,
            title: true,
            location: true,
            images: true,
            guide: {
              select: {
                user: {
                  select: {
                    firstName: true,
                    lastName: true
                  }
                }
              }
            }
          }
        },
        payment: true
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    res.status(200).json({
      success: true,
      data: bookings
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get all bookings for guide's experiences
 * @route GET /api/bookings/guide
 */
exports.getGuideBookings = async (req, res, next) => {
  try {
    // Check if user is a guide
    const guide = await prisma.guide.findFirst({
      where: { userId: req.user.id }
    });

    if (!guide) {
      return next(new AppError('Only guides can access this resource', 403));
    }

    const bookings = await prisma.booking.findMany({
      where: {
        guideId: guide.id
      },
      include: {
        tourist: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phoneNumber: true,
            avatar: true
          }
        },
        experience: {
          select: {
            id: true,
            title: true,
            location: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    res.status(200).json({
      success: true,
      data: bookings
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get booking by ID
 * @route GET /api/bookings/:id
 */
exports.getBookingById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const booking = await prisma.booking.findUnique({
      where: { id },
      include: {
        tourist: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phoneNumber: true,
            avatar: true
          }
        },
        experience: {
          include: {
            guide: {
              select: {
                id: true,
                user: {
                  select: {
                    firstName: true,
                    lastName: true,
                    avatar: true
                  }
                }
              }
            }
          }
        },
        payment: true
      }
    });

    if (!booking) {
      return next(new AppError('Booking not found', 404));
    }

    // Check if user is authorized to view this booking
    const guide = await prisma.guide.findFirst({
      where: { userId: req.user.id }
    });

    const isGuideOfExperience = guide && booking.guideId === guide.id;
    const isBookingOwner = booking.touristId === req.user.id;

    if (!isGuideOfExperience && !isBookingOwner && req.user.userType !== 'ADMIN') {
      return next(new AppError('Not authorized to view this booking', 403));
    }

    res.status(200).json({
      success: true,
      data: booking
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Create booking
 * @route POST /api/bookings
 */
exports.createBooking = async (req, res, next) => {
  try {
    const {
      experienceId,
      bookingDate,
      startTime,
      guestCount,
      notes,
      currency
    } = req.body;

    if (!experienceId || !bookingDate || !guestCount) {
      return next(new AppError('experienceId, bookingDate and guestCount are required', 400));
    }

    // Check if experience exists and is active
    const experience = await prisma.experience.findFirst({
      where: {
        id: experienceId,
        status: 'ACTIVE'
      }
    });

    if (!experience) {
      return next(new AppError('Experience not found or not available', 404));
    }

    // Build start/end times. startTime is "HH:MM" combined with bookingDate;
    // endTime derives from the experience duration (minutes).
    const date = new Date(bookingDate);
    if (Number.isNaN(date.getTime())) {
      return next(new AppError('Invalid booking date', 400));
    }

    const start = new Date(date);
    if (startTime && /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/.test(startTime)) {
      const [hours, minutes] = startTime.split(':').map(Number);
      start.setHours(hours, minutes, 0, 0);
    } else {
      start.setHours(9, 0, 0, 0); // default start time
    }

    if (start < new Date()) {
      return next(new AppError('Booking date must be in the future', 400));
    }

    const end = new Date(start.getTime() + experience.duration * 60 * 1000);

    // Check group size
    const guests = parseInt(guestCount, 10);
    if (!guests || guests <= 0 || guests > experience.maxGroupSize) {
      return next(new AppError(`Number of guests must be between 1 and ${experience.maxGroupSize}`, 400));
    }

    // Calculate total price
    const totalPrice = Number(experience.pricePerPerson) * guests;

    // Create booking
    const booking = await prisma.booking.create({
      data: {
        touristId: req.user.id,
        guideId: experience.guideId,
        experienceId,
        bookingDate: date,
        startTime: start,
        endTime: end,
        guestCount: guests,
        totalPrice,
        currency: currency || experience.currency,
        notes,
        status: 'PENDING'
      }
    });

    res.status(201).json({
      success: true,
      message: 'Booking created successfully',
      data: {
        booking,
        paymentRequired: true
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update booking status
 * @route PATCH /api/bookings/:id/status
 */
exports.updateBookingStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    // Check if booking exists
    const booking = await prisma.booking.findUnique({
      where: { id }
    });

    if (!booking) {
      return next(new AppError('Booking not found', 404));
    }

    // Check if user is authorized to update this booking
    const guide = await prisma.guide.findFirst({
      where: { userId: req.user.id }
    });

    const isGuideOfExperience = guide && booking.guideId === guide.id;
    const isBookingOwner = booking.touristId === req.user.id;

    // Validate status change permissions
    if (status === 'CONFIRMED' || status === 'COMPLETED') {
      // Only guide can confirm or complete
      if (!isGuideOfExperience) {
        return next(new AppError('Only the guide can confirm or complete bookings', 403));
      }
    } else if (status === 'CANCELLED') {
      // Only booking owner (or the guide) can cancel
      if (!isBookingOwner && !isGuideOfExperience) {
        return next(new AppError('Only the booking owner or guide can cancel bookings', 403));
      }

      // Check if booking is already confirmed and within 24 hours of experience
      if (booking.status === 'CONFIRMED' && isBookingOwner) {
        const hoursUntilBooking = (new Date(booking.startTime) - new Date()) / (1000 * 60 * 60);

        if (hoursUntilBooking < 24) {
          return next(new AppError('Bookings cannot be cancelled within 24 hours of the experience', 400));
        }
      }
    } else {
      return next(new AppError('Invalid status', 400));
    }

    // Update booking status
    const updatedBooking = await prisma.booking.update({
      where: { id },
      data: { status }
    });

    res.status(200).json({
      success: true,
      message: `Booking ${status.toLowerCase()} successfully`,
      data: updatedBooking
    });
  } catch (error) {
    next(error);
  }
};
