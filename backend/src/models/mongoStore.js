import crypto from 'crypto';
import mongoose from 'mongoose';
import { MongoModels } from './schemas.js';
import {
  initialUsers,
  initialDoctors,
  initialClinics,
  initialSpecializations,
  initialDoctorAvailabilities,
  initialAppointments,
  initialPrescriptions,
  initialMedicalRecords,
  initialNotifications,
  initialAuditLogs,
  initialPatientProfiles
} from '../seed/seedData.js';

const toPlain = (doc) => {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  obj.id = obj.id || String(obj._id);
  delete obj._id;
  delete obj.__v;
  return obj;
};

const isObjectId = (val) => mongoose.Types.ObjectId.isValid(val);

const generateAppointmentNumber = () =>
  `MFA-${Date.now().toString().slice(-6)}-${crypto.randomInt(100, 999)}`;

const dayNameForDate = (dateString) => {
  const dateObj = new Date(`${dateString}T00:00:00`);
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return days[dateObj.getDay()];
};

const findByIdSafe = async (Model, id) => {
  if (!id) return null;
  if (isObjectId(id)) {
    const doc = await Model.findById(id).lean();
    if (doc) return toPlain(doc);
  }
  return null;
};

export const isMongoReady = () => mongoose.connection.readyState === 1;

/**
 * Seeds MongoDB Atlas collections ONLY when empty (never overwrites live data).
 */
export const seedMongoIfEmpty = async () => {
  if (!isMongoReady()) return { seeded: false, reason: 'NOT_CONNECTED' };
  const userCount = await MongoModels.User.countDocuments();
  if (userCount > 0) return { seeded: false, reason: 'ALREADY_POPULATED' };

  const idMap = new Map();

  for (const c of initialClinics) {
    const created = await MongoModels.Clinic.create({
      name: c.name,
      address: c.address,
      city: c.city,
      phone: c.phone || '',
      email: c.email || '',
      departments: c.departments || [],
      operatingHours: c.operatingHours || '08:00 AM - 08:00 PM',
      consultationModes: c.consultationModes || ['IN_PERSON', 'VIDEO']
    });
    idMap.set(c.id, String(created._id));
  }

  for (const s of initialSpecializations) {
    await MongoModels.Specialization.updateOne(
      { name: s.name },
      { $setOnInsert: { name: s.name, description: s.description || '', icon: s.icon || 'Stethoscope', active: true } },
      { upsert: true }
    );
  }

  for (const d of initialDoctors) {
    const created = await MongoModels.Doctor.create({
      name: d.name,
      email: d.email.toLowerCase(),
      specialization: d.specialization,
      department: d.department || d.specialization,
      qualifications: d.qualifications || '',
      experienceYears: d.experienceYears || 0,
      bio: d.bio || '',
      languages: d.languages || ['English'],
      consultationFee: d.consultationFee || 0,
      clinicId: idMap.get(d.clinicId) || d.clinicId || 'clinic_1',
      clinicName: d.clinicName || 'MediFlow AI Central Clinic',
      rating: d.rating || 0,
      reviewCount: d.reviewCount || 0,
      verificationStatus: d.verificationStatus || 'VERIFIED',
      consultationModes: d.consultationModes || ['IN_PERSON', 'VIDEO'],
      imageUrl: d.imageUrl || '',
      availableDays: d.availableDays || ['Monday', 'Wednesday', 'Friday'],
      availableTimeSlots: d.availableTimeSlots || []
    });
    idMap.set(d.id, String(created._id));
  }

  for (const a of initialDoctorAvailabilities) {
    const mappedDocId = idMap.get(a.doctorId) || a.doctorId;
    await MongoModels.DoctorAvailability.updateOne(
      { doctorId: mappedDocId },
      {
        $setOnInsert: {
          doctorId: mappedDocId,
          clinicId: idMap.get(a.clinicId) || a.clinicId || 'clinic_1',
          workingDays: a.workingDays || ['Monday', 'Wednesday', 'Friday'],
          startTime: a.startTime || '09:00 AM',
          endTime: a.endTime || '05:00 PM',
          slotDurationMinutes: a.slotDurationMinutes || 30,
          breaks: a.breaks || [],
          leaveDates: a.leaveDates || [],
          consultationModes: a.consultationModes || ['IN_PERSON', 'VIDEO']
        }
      },
      { upsert: true }
    );
  }

  for (const u of initialUsers) {
    const mappedDocId = u.docId ? idMap.get(u.docId) || u.docId : '';
    const created = await MongoModels.User.create({
      name: u.name,
      email: u.email.toLowerCase(),
      phone: u.phone || '',
      passwordHash: u.passwordHash,
      role: (u.role || 'PATIENT').toUpperCase(),
      accountStatus: u.accountStatus || 'ACTIVE',
      emailVerified: Boolean(u.emailVerified),
      gender: u.gender || 'Not Specified',
      dateOfBirth: u.dateOfBirth || '',
      city: u.city || '',
      avatar: u.avatar || '',
      docId: mappedDocId
    });
    idMap.set(u.id, String(created._id));
    if (mappedDocId && isObjectId(mappedDocId)) {
      await MongoModels.Doctor.findByIdAndUpdate(mappedDocId, { userId: String(created._id) });
    }
  }

  for (const p of initialPatientProfiles) {
    const mappedUserId = idMap.get(p.userId);
    if (!mappedUserId) continue;
    await MongoModels.Patient.updateOne(
      { userId: mappedUserId },
      {
        $setOnInsert: {
          userId: mappedUserId,
          bloodGroup: p.bloodGroup || '',
          allergies: p.allergies || [],
          chronicConditions: p.chronicConditions || [],
          emergencyContactName: p.emergencyContactName || '',
          emergencyContactPhone: p.emergencyContactPhone || '',
          medicalHistoryNotes: p.medicalHistoryNotes || ''
        }
      },
      { upsert: true }
    );
  }

  for (const appt of initialAppointments) {
    await MongoModels.Appointment.create({
      appointmentNumber: appt.appointmentNumber || generateAppointmentNumber(),
      patientId: idMap.get(appt.patientId) || appt.patientId,
      patientName: appt.patientName,
      patientEmail: appt.patientEmail || '',
      patientPhone: appt.patientPhone || '',
      doctorId: idMap.get(appt.doctorId) || appt.doctorId,
      doctorName: appt.doctorName,
      department: appt.department,
      clinicId: idMap.get(appt.clinicId) || appt.clinicId || 'clinic_1',
      clinicName: appt.clinicName || 'MediFlow AI Central Clinic',
      appointmentDate: appt.appointmentDate,
      startTime: appt.startTime,
      endTime: appt.endTime || '',
      consultationType: appt.consultationType || 'IN_PERSON',
      reasonForVisit: appt.reasonForVisit || 'General Consultation',
      status: appt.status || 'CONFIRMED',
      videoMeetingUrl: appt.videoMeetingUrl || '',
      doctorNotes: appt.doctorNotes || '',
      rescheduleHistory: appt.rescheduleHistory || []
    }).catch(() => {});
  }

  for (const pr of initialPrescriptions) {
    await MongoModels.Prescription.create({
      appointmentId: pr.appointmentId || '',
      patientId: idMap.get(pr.patientId) || pr.patientId,
      patientName: pr.patientName,
      doctorId: idMap.get(pr.doctorId) || pr.doctorId,
      doctorName: pr.doctorName,
      department: pr.department || 'General Medicine',
      diagnosis: pr.diagnosis,
      symptoms: pr.symptoms || '',
      medications: pr.medications || [],
      advice: pr.advice || '',
      followUpDate: pr.followUpDate || ''
    }).catch(() => {});
  }

  for (const rec of initialMedicalRecords) {
    await MongoModels.MedicalRecord.create({
      patientId: idMap.get(rec.patientId) || rec.patientId,
      patientName: rec.patientName || '',
      fileName: rec.fileName,
      fileSize: rec.fileSize || '',
      recordType: rec.recordType || 'LAB_REPORT',
      description: rec.description || '',
      fileUrl: rec.fileUrl || '',
      uploadedAt: rec.uploadedAt || new Date().toISOString().split('T')[0]
    }).catch(() => {});
  }

  for (const n of initialNotifications) {
    await MongoModels.Notification.create({
      userId: idMap.get(n.userId) || n.userId,
      title: n.title,
      message: n.message,
      type: n.type || 'APPOINTMENT',
      read: Boolean(n.read)
    }).catch(() => {});
  }

  for (const l of initialAuditLogs.slice(0, 20)) {
    await MongoModels.AuditLog.create({
      userId: idMap.get(l.userId) || l.userId || 'SYSTEM',
      userName: l.userName || 'System Event',
      userRole: l.userRole || 'SYSTEM',
      action: l.action,
      entityType: l.entityType,
      entityId: l.entityId || '',
      details: l.details || ''
    }).catch(() => {});
  }

  return { seeded: true, users: initialUsers.length, doctors: initialDoctors.length };
};

export const mongoStore = {
  reset() {
    throw new Error('Destructive reset() is disabled when connected to MongoDB Atlas.');
  },

  async findUserByEmail(email) {
    if (!email) return null;
    const doc = await MongoModels.User.findOne({ email: String(email).toLowerCase().trim() }).lean();
    return toPlain(doc);
  },

  async findUserById(id) {
    return findByIdSafe(MongoModels.User, id);
  },

  async createUser(userData) {
    const email = String(userData.email).toLowerCase().trim();
    const existing = await this.findUserByEmail(email);
    if (existing) throw new Error('An account with this email address already exists.');

    const created = await MongoModels.User.create({
      name: userData.name,
      email,
      phone: userData.phone || '',
      passwordHash: userData.passwordHash,
      role: (userData.role || 'PATIENT').toUpperCase(),
      accountStatus: userData.accountStatus || 'ACTIVE',
      emailVerified: Boolean(userData.emailVerified),
      verificationTokenHash: userData.verificationTokenHash || '',
      verificationExpiresAt: userData.verificationExpiresAt || null,
      passwordResetTokenHash: userData.passwordResetTokenHash || '',
      passwordResetExpiresAt: userData.passwordResetExpiresAt || null,
      gender: userData.gender || 'Not Specified',
      dateOfBirth: userData.dateOfBirth || '',
      city: userData.city || '',
      avatar: userData.avatar || '',
      docId: userData.docId || ''
    });
    const user = toPlain(created);

    if (user.role === 'PATIENT') {
      await MongoModels.Patient.updateOne(
        { userId: user.id },
        {
          $setOnInsert: {
            userId: user.id,
            bloodGroup: userData.bloodGroup || '',
            allergies: userData.allergies || [],
            chronicConditions: userData.chronicConditions || [],
            emergencyContactName: userData.emergencyContactName || '',
            emergencyContactPhone: userData.emergencyContactPhone || '',
            medicalHistoryNotes: userData.medicalHistoryNotes || ''
          }
        },
        { upsert: true }
      );
    }

    await this.logAudit({
      userId: user.id,
      userName: user.name,
      userRole: user.role,
      action: 'USER_REGISTERED',
      entityType: 'USER',
      entityId: user.id,
      details: `New ${user.role} account registered.`
    });

    return user;
  },

  async getAllUsers() {
    const docs = await MongoModels.User.find().lean();
    return docs.map(toPlain);
  },

  async updateUser(id, updateData) {
    if (!isObjectId(id)) return null;
    const updated = await MongoModels.User.findByIdAndUpdate(id, { $set: updateData }, { new: true }).lean();
    return toPlain(updated);
  },

  async deleteUserAccount(userId) {
    if (!isObjectId(userId)) return null;
    const user = await this.findUserById(userId);
    if (!user) return null;
    if (user.role === 'ADMIN') {
      const adminCount = await MongoModels.User.countDocuments({ role: 'ADMIN' });
      if (adminCount <= 1) throw new Error('Cannot delete the last remaining administrator account.');
    }

    await Promise.all([
      MongoModels.User.findByIdAndDelete(userId),
      MongoModels.Patient.deleteOne({ userId }),
      MongoModels.MedicalRecord.deleteMany({ patientId: userId }),
      MongoModels.Notification.deleteMany({ userId }),
      MongoModels.UserSession.deleteMany({ userId }),
      MongoModels.Appointment.updateMany(
        { patientId: userId, status: { $in: ['PENDING', 'CONFIRMED', 'RESCHEDULED'] } },
        { $set: { status: 'CANCELLED', cancellationReason: 'Patient account deleted' } }
      )
    ]);

    await this.logAudit({
      userId,
      userName: 'Deleted User',
      userRole: user.role,
      action: 'ACCOUNT_DELETED',
      entityType: 'USER',
      entityId: userId,
      details: `Account (${user.role}), profile, records, and notifications removed per user request.`
    });

    return { success: true };
  },

  async getPatientProfile(userId) {
    const user = await this.findUserById(userId);
    if (!user) return null;
    const profile = await MongoModels.Patient.findOne({ userId: user.id }).lean();
    return profile ? { ...user, ...toPlain(profile), id: user.id } : user;
  },

  async updatePatientProfile(userId, data) {
    if (!isObjectId(userId)) return null;
    const userUpdates = {};
    for (const k of ['name', 'phone', 'city', 'dateOfBirth', 'gender']) {
      if (data[k] !== undefined) userUpdates[k] = data[k];
    }
    if (Object.keys(userUpdates).length > 0) {
      await MongoModels.User.findByIdAndUpdate(userId, { $set: userUpdates });
    }
    const profileUpdates = {};
    for (const k of ['bloodGroup', 'allergies', 'chronicConditions', 'emergencyContactName', 'emergencyContactPhone', 'medicalHistoryNotes']) {
      if (data[k] !== undefined) profileUpdates[k] = data[k];
    }
    if (Object.keys(profileUpdates).length > 0) {
      await MongoModels.Patient.updateOne({ userId }, { $set: profileUpdates }, { upsert: true });
    }
    return this.getPatientProfile(userId);
  },

  async getAllPatients() {
    const docs = await MongoModels.User.find({ role: 'PATIENT' }).lean();
    return docs.map(toPlain);
  },

  async getAllDoctors(filter = {}) {
    const query = {};
    if (filter.specialization) query.specialization = new RegExp(`^${String(filter.specialization).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
    if (filter.department) query.department = new RegExp(`^${String(filter.department).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
    if (filter.clinicId) query.clinicId = filter.clinicId;
    if (filter.consultationMode) query.consultationModes = filter.consultationMode;
    if (filter.search) {
      const rx = new RegExp(String(filter.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ name: rx }, { specialization: rx }, { department: rx }, { clinicName: rx }];
    }
    const docs = await MongoModels.Doctor.find(query).lean();
    return docs.map(toPlain);
  },

  async getDoctorById(id) {
    return findByIdSafe(MongoModels.Doctor, id);
  },

  async createDoctor(docData) {
    const created = await MongoModels.Doctor.create({
      userId: docData.userId || '',
      name: docData.name,
      email: String(docData.email).toLowerCase().trim(),
      specialization: docData.specialization,
      department: docData.department || docData.specialization,
      qualifications: docData.qualifications || 'MBBS, MD',
      experienceYears: Number(docData.experienceYears) || 0,
      bio: docData.bio || '',
      languages: docData.languages || ['English'],
      consultationFee: Number(docData.consultationFee) || 0,
      clinicId: docData.clinicId || 'clinic_1',
      clinicName: docData.clinicName || 'MediFlow AI Central Hospital',
      rating: 0,
      reviewCount: 0,
      verificationStatus: docData.verificationStatus || 'PENDING',
      consultationModes: docData.consultationModes || ['IN_PERSON', 'VIDEO'],
      imageUrl: docData.imageUrl || '',
      availableDays: docData.availableDays || ['Monday', 'Wednesday', 'Friday'],
      availableTimeSlots: docData.availableTimeSlots || ['09:00 AM', '10:00 AM', '11:00 AM', '02:00 PM', '03:00 PM', '04:00 PM']
    });
    const doc = toPlain(created);
    await MongoModels.DoctorAvailability.updateOne(
      { doctorId: doc.id },
      {
        $setOnInsert: {
          doctorId: doc.id,
          clinicId: doc.clinicId,
          workingDays: doc.availableDays,
          consultationModes: doc.consultationModes
        }
      },
      { upsert: true }
    );
    await this.logAudit({
      userId: 'ADMIN',
      userName: 'Administrator',
      userRole: 'ADMIN',
      action: 'CREATE_DOCTOR',
      entityType: 'DOCTOR',
      entityId: doc.id,
      details: `Created doctor profile for ${doc.name} (${doc.specialization})`
    });
    return doc;
  },

  async updateDoctor(id, data) {
    if (!isObjectId(id)) return null;
    const updated = await MongoModels.Doctor.findByIdAndUpdate(id, { $set: data }, { new: true }).lean();
    return toPlain(updated);
  },

  async deleteDoctor(id) {
    const doc = await this.getDoctorById(id);
    if (isObjectId(id)) await MongoModels.Doctor.findByIdAndDelete(id);
    await MongoModels.DoctorAvailability.deleteOne({ doctorId: id });
    if (doc) {
      await MongoModels.User.deleteOne({ email: doc.email });
      await this.logAudit({
        userId: 'ADMIN',
        userName: 'Administrator',
        userRole: 'ADMIN',
        action: 'DELETE_DOCTOR',
        entityType: 'DOCTOR',
        entityId: id,
        details: `Removed doctor profile ${doc.name} (${doc.specialization})`
      });
    }
    return { success: true };
  },

  async getAllClinics() {
    return (await MongoModels.Clinic.find().lean()).map(toPlain);
  },

  async getAllSpecializations() {
    const [specs, doctors] = await Promise.all([
      MongoModels.Specialization.find().lean(),
      MongoModels.Doctor.find({}, { specialization: 1, department: 1 }).lean()
    ]);
    return specs.map((s) => {
      const plain = toPlain(s);
      const target = plain.name.toLowerCase();
      plain.doctorCount = doctors.filter(
        (d) => (d.specialization || '').toLowerCase() === target || (d.department || '').toLowerCase() === target
      ).length;
      return plain;
    });
  },

  async createSpecialization(data) {
    const created = await MongoModels.Specialization.create({
      name: data.name,
      description: data.description || '',
      icon: data.icon || 'Stethoscope',
      active: true,
      doctorCount: 0
    });
    return toPlain(created);
  },

  async getDoctorAvailability(doctorId) {
    const avail = await MongoModels.DoctorAvailability.findOne({ doctorId }).lean();
    if (avail) return toPlain(avail);
    const doctor = await this.getDoctorById(doctorId);
    if (!doctor) return null;
    const created = await MongoModels.DoctorAvailability.create({
      doctorId,
      clinicId: doctor.clinicId,
      workingDays: doctor.availableDays || ['Monday', 'Wednesday', 'Friday'],
      consultationModes: doctor.consultationModes || ['IN_PERSON', 'VIDEO']
    });
    return toPlain(created);
  },

  async updateDoctorAvailability(doctorId, data) {
    const updated = await MongoModels.DoctorAvailability.findOneAndUpdate(
      { doctorId },
      { $set: data },
      { upsert: true, new: true }
    ).lean();
    return toPlain(updated);
  },

  async getDoctorSlotsForDate(doctorId, dateString) {
    const doctor = await this.getDoctorById(doctorId);
    if (!doctor) throw new Error('Doctor not found');
    const avail = await this.getDoctorAvailability(doctorId);
    const dayName = dayNameForDate(dateString);

    if (!avail.workingDays.includes(dayName)) {
      return { date: dateString, day: dayName, isWorkingDay: false, reason: `${doctor.name} is not scheduled to work on ${dayName}s.`, slots: [] };
    }
    if ((avail.leaveDates || []).includes(dateString)) {
      return { date: dateString, day: dayName, isWorkingDay: false, reason: `${doctor.name} is on leave on this date.`, slots: [] };
    }

    const slots = doctor.availableTimeSlots?.length
      ? [...doctor.availableTimeSlots]
      : ['09:00 AM', '09:30 AM', '10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM', '02:00 PM', '02:30 PM', '03:00 PM', '03:30 PM', '04:00 PM'];

    const booked = await MongoModels.Appointment.find({
      doctorId,
      appointmentDate: dateString,
      status: { $nin: ['CANCELLED', 'REJECTED'] }
    }, { startTime: 1 }).lean();

    const bookedTimes = new Set(booked.map((a) => a.startTime));
    return {
      date: dateString,
      day: dayName,
      isWorkingDay: true,
      doctor: { id: doctor.id, name: doctor.name, fee: doctor.consultationFee },
      slots: slots.map((time) => ({ time, available: !bookedTimes.has(time), status: bookedTimes.has(time) ? 'BOOKED' : 'AVAILABLE' }))
    };
  },

  async getAllAppointments(filter = {}) {
    const query = {};
    if (filter.patientId) query.patientId = filter.patientId;
    if (filter.doctorId) query.doctorId = filter.doctorId;
    if (filter.clinicId) query.clinicId = filter.clinicId;
    if (filter.status) query.status = filter.status;
    if (filter.date) query.appointmentDate = filter.date;
    if (filter.search) {
      const rx = new RegExp(String(filter.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ appointmentNumber: rx }, { patientName: rx }, { doctorName: rx }, { department: rx }];
    }
    const docs = await MongoModels.Appointment.find(query).sort({ createdAt: -1 }).lean();
    return docs.map(toPlain);
  },

  async getAppointmentById(id) {
    if (!id) return null;
    if (isObjectId(id)) {
      const byId = await MongoModels.Appointment.findById(id).lean();
      if (byId) return toPlain(byId);
    }
    const byNum = await MongoModels.Appointment.findOne({ appointmentNumber: id }).lean();
    return toPlain(byNum);
  },

  async createAppointment(data) {
    const { patientId, doctorId, appointmentDate, startTime, consultationType, reasonForVisit } = data;
    const doctor = await this.getDoctorById(doctorId);
    if (!doctor) throw new Error('Doctor not found');
    const patient = await this.findUserById(patientId);
    if (!patient) throw new Error('Patient not found');

    const avail = await this.getDoctorAvailability(doctorId);
    if (avail) {
      const dayName = dayNameForDate(appointmentDate);
      if (avail.workingDays?.length && !avail.workingDays.includes(dayName)) {
        throw new Error(`${doctor.name} does not consult on ${dayName}s.`);
      }
      if ((avail.leaveDates || []).includes(appointmentDate)) {
        throw new Error(`${doctor.name} is on leave on ${appointmentDate}.`);
      }
    }

    const mode = (consultationType || 'IN_PERSON').toUpperCase();
    const appointmentNumber = generateAppointmentNumber();
    const videoUrl = mode === 'VIDEO' ? `https://meet.jit.si/mediflow-ai-${crypto.randomBytes(8).toString('hex')}` : '';

    let created;
    try {
      created = await MongoModels.Appointment.create({
        appointmentNumber,
        patientId,
        patientName: data.patientName || patient.name,
        patientEmail: patient.email,
        patientPhone: patient.phone || '',
        doctorId,
        doctorName: doctor.name,
        department: doctor.department,
        clinicId: doctor.clinicId,
        clinicName: doctor.clinicName,
        appointmentDate,
        startTime,
        endTime: data.endTime || '',
        consultationType: mode,
        reasonForVisit: reasonForVisit || 'General Health Consultation',
        status: 'CONFIRMED',
        videoMeetingUrl: videoUrl,
        rescheduleHistory: []
      });
    } catch (err) {
      if (err && err.code === 11000) {
        throw new Error(`This time slot (${startTime} on ${appointmentDate}) is already booked and no longer available. Please choose a different slot.`);
      }
      throw err;
    }

    const appt = toPlain(created);
    await this.createNotification({
      userId: patientId,
      title: 'Appointment Confirmed',
      message: `Your ${mode === 'VIDEO' ? 'teleconsultation' : 'in-person appointment'} with ${doctor.name} on ${appointmentDate} at ${startTime} has been confirmed. (Ref: ${appointmentNumber})`,
      type: 'APPOINTMENT'
    });
    const docUser = await this.findUserByEmail(doctor.email);
    if (docUser) {
      await this.createNotification({
        userId: docUser.id,
        title: 'New Patient Booking',
        message: `${appt.patientName} has booked an appointment on ${appointmentDate} at ${startTime}.`,
        type: 'APPOINTMENT'
      });
    }
    await this.logAudit({
      userId: patientId,
      userName: appt.patientName,
      userRole: 'PATIENT',
      action: 'BOOK_APPOINTMENT',
      entityType: 'APPOINTMENT',
      entityId: appointmentNumber,
      details: `Scheduled ${mode} appointment with ${doctor.name} on ${appointmentDate} at ${startTime}`
    });
    return appt;
  },

  async rescheduleAppointment(id, { newDate, newStartTime, reason, updatedBy }) {
    const appt = await this.getAppointmentById(id);
    if (!appt) throw new Error('Appointment not found');
    if (['CANCELLED', 'COMPLETED'].includes(appt.status)) {
      throw new Error(`Cannot reschedule an appointment that is already ${appt.status.toLowerCase()}.`);
    }

    const avail = await this.getDoctorAvailability(appt.doctorId);
    if (avail) {
      const dayName = dayNameForDate(newDate);
      if (avail.workingDays?.length && !avail.workingDays.includes(dayName)) {
        throw new Error(`${appt.doctorName} does not consult on ${dayName}s.`);
      }
      if ((avail.leaveDates || []).includes(newDate)) {
        throw new Error(`${appt.doctorName} is on leave on ${newDate}.`);
      }
    }

    const historyEntry = {
      fromDate: appt.appointmentDate,
      fromTime: appt.startTime,
      toDate: newDate,
      toTime: newStartTime,
      reason: reason || 'Schedule adjustment',
      timestamp: new Date().toISOString(),
      updatedBy: updatedBy || 'PATIENT'
    };

    try {
      const updated = await MongoModels.Appointment.findByIdAndUpdate(
        appt.id,
        {
          $set: { appointmentDate: newDate, startTime: newStartTime, status: 'RESCHEDULED' },
          $push: { rescheduleHistory: historyEntry }
        },
        { new: true }
      ).lean();
      const plain = toPlain(updated);
      await this.createNotification({
        userId: appt.patientId,
        title: 'Appointment Rescheduled',
        message: `Your appointment with ${appt.doctorName} has been rescheduled to ${newDate} at ${newStartTime}. (Ref: ${appt.appointmentNumber})`,
        type: 'APPOINTMENT'
      });
      await this.logAudit({
        userId: appt.patientId,
        userName: appt.patientName,
        userRole: updatedBy || 'PATIENT',
        action: 'RESCHEDULE_APPOINTMENT',
        entityType: 'APPOINTMENT',
        entityId: appt.appointmentNumber,
        details: `Rescheduled from ${appt.appointmentDate} ${appt.startTime} to ${newDate} ${newStartTime}.`
      });
      return plain;
    } catch (err) {
      if (err && err.code === 11000) {
        throw new Error(`The requested new slot (${newStartTime} on ${newDate}) is already booked. Please choose another time.`);
      }
      throw err;
    }
  },

  async cancelAppointment(id, { reason, cancelledBy }) {
    const appt = await this.getAppointmentById(id);
    if (!appt) throw new Error('Appointment not found');
    if (appt.status === 'CANCELLED') throw new Error('Appointment is already cancelled.');
    if (appt.status === 'COMPLETED') throw new Error('Cannot cancel a completed consultation.');

    const updated = await MongoModels.Appointment.findByIdAndUpdate(
      appt.id,
      { $set: { status: 'CANCELLED', cancellationReason: reason || 'Cancelled by user' } },
      { new: true }
    ).lean();

    await this.createNotification({
      userId: appt.patientId,
      title: 'Appointment Cancelled',
      message: `Your appointment with ${appt.doctorName} on ${appt.appointmentDate} has been cancelled. Reason: ${reason || 'Cancelled by user'}`,
      type: 'APPOINTMENT'
    });
    await this.logAudit({
      userId: appt.patientId,
      userName: appt.patientName,
      userRole: cancelledBy || 'PATIENT',
      action: 'CANCEL_APPOINTMENT',
      entityType: 'APPOINTMENT',
      entityId: appt.appointmentNumber,
      details: `Cancelled appointment on ${appt.appointmentDate}.`
    });
    return toPlain(updated);
  },

  async updateAppointmentStatus(id, { status, doctorNotes, updatedBy }) {
    const appt = await this.getAppointmentById(id);
    if (!appt) throw new Error('Appointment not found');
    const updates = { status };
    if (doctorNotes !== undefined) updates.doctorNotes = doctorNotes;

    const updated = await MongoModels.Appointment.findByIdAndUpdate(appt.id, { $set: updates }, { new: true }).lean();
    await this.createNotification({
      userId: appt.patientId,
      title: `Appointment Status: ${status}`,
      message: `Your appointment with ${appt.doctorName} has been updated to "${status}".`,
      type: 'APPOINTMENT'
    });
    await this.logAudit({
      userId: updatedBy || 'DOCTOR',
      userName: updatedBy || 'Staff',
      userRole: 'STAFF',
      action: 'UPDATE_APPOINTMENT_STATUS',
      entityType: 'APPOINTMENT',
      entityId: appt.appointmentNumber,
      details: `Status changed from ${appt.status} to ${status}`
    });
    return toPlain(updated);
  },

  async getPrescriptionById(id) {
    return findByIdSafe(MongoModels.Prescription, id);
  },

  async getAllPrescriptions(filter = {}) {
    const query = {};
    if (filter.patientId) query.patientId = filter.patientId;
    if (filter.doctorId) query.doctorId = filter.doctorId;
    if (filter.appointmentId) query.appointmentId = filter.appointmentId;
    const docs = await MongoModels.Prescription.find(query).sort({ createdAt: -1 }).lean();
    return docs.map(toPlain);
  },

  async createPrescription(data) {
    const created = await MongoModels.Prescription.create({
      appointmentId: data.appointmentId || '',
      patientId: data.patientId,
      patientName: data.patientName,
      doctorId: data.doctorId,
      doctorName: data.doctorName,
      department: data.department || 'General Medicine',
      diagnosis: data.diagnosis,
      symptoms: data.symptoms || '',
      medications: data.medications || [],
      advice: data.advice || '',
      followUpDate: data.followUpDate || '',
      issuedAt: new Date()
    });
    const pres = toPlain(created);

    if (data.appointmentId) {
      const appt = await this.getAppointmentById(data.appointmentId);
      if (appt) {
        const nextNote = appt.doctorNotes ? `${appt.doctorNotes} | Digital Prescription Created` : 'Digital Prescription Created';
        await MongoModels.Appointment.findByIdAndUpdate(appt.id, { $set: { status: 'COMPLETED', doctorNotes: nextNote } });
      }
    }

    await this.createNotification({
      userId: data.patientId,
      title: 'Digital Prescription Issued',
      message: `${data.doctorName} has issued your official prescription.`,
      type: 'PRESCRIPTION'
    });
    await this.logAudit({
      userId: data.doctorId,
      userName: data.doctorName,
      userRole: 'DOCTOR',
      action: 'ISSUE_PRESCRIPTION',
      entityType: 'PRESCRIPTION',
      entityId: pres.id,
      details: `Prescription issued for patient ${data.patientName}.`
    });
    return pres;
  },

  async getRecordById(id) {
    return findByIdSafe(MongoModels.MedicalRecord, id);
  },

  async getRecordsByPatient(patientId) {
    const docs = await MongoModels.MedicalRecord.find({ patientId }).sort({ createdAt: -1 }).lean();
    return docs.map(toPlain);
  },

  async createRecord(data) {
    const created = await MongoModels.MedicalRecord.create({
      patientId: data.patientId,
      patientName: data.patientName || '',
      fileName: data.fileName,
      fileSize: data.fileSize || '1.0 MB',
      mimeType: data.mimeType || '',
      recordType: data.recordType || 'LAB_REPORT',
      description: data.description || '',
      fileUrl: data.fileUrl || '',
      storageKey: data.storageKey || '',
      uploadedAt: new Date().toISOString().split('T')[0]
    });
    return toPlain(created);
  },

  async deleteRecord(id) {
    if (isObjectId(id)) await MongoModels.MedicalRecord.findByIdAndDelete(id);
    return { success: true };
  },

  async getNotificationById(id) {
    return findByIdSafe(MongoModels.Notification, id);
  },

  async getNotifications(userId) {
    const docs = await MongoModels.Notification.find({ userId }).sort({ createdAt: -1 }).lean();
    return docs.map(toPlain);
  },

  async createNotification(notifData) {
    const created = await MongoModels.Notification.create({
      userId: notifData.userId,
      title: notifData.title,
      message: notifData.message,
      type: notifData.type || 'APPOINTMENT',
      read: false
    });
    return toPlain(created);
  },

  async markNotificationRead(id) {
    if (!isObjectId(id)) return null;
    const updated = await MongoModels.Notification.findByIdAndUpdate(id, { $set: { read: true } }, { new: true }).lean();
    return toPlain(updated);
  },

  async markAllNotificationsRead(userId) {
    await MongoModels.Notification.updateMany({ userId }, { $set: { read: true } });
    return { success: true };
  },

  async deleteNotification(id) {
    if (!isObjectId(id)) return null;
    const removed = await MongoModels.Notification.findByIdAndDelete(id).lean();
    return toPlain(removed);
  },

  async logAudit(logData) {
    const created = await MongoModels.AuditLog.create({
      userId: logData.userId || 'SYSTEM',
      userName: logData.userName || 'System',
      userRole: logData.userRole || 'SYSTEM',
      action: logData.action,
      entityType: logData.entityType,
      entityId: logData.entityId || '',
      details: logData.details || '',
      timestamp: new Date()
    });
    return toPlain(created);
  },

  async getAuditLogs(limit = 50) {
    const docs = await MongoModels.AuditLog.find().sort({ timestamp: -1 }).limit(limit).lean();
    return docs.map(toPlain);
  },

  async getAnalyticsOverview() {
    const [totalPatients, doctors, appointments, totalClinics] = await Promise.all([
      MongoModels.User.countDocuments({ role: 'PATIENT' }),
      MongoModels.Doctor.find({}, { department: 1 }).lean(),
      MongoModels.Appointment.find({}, { status: 1, department: 1, consultationType: 1, appointmentDate: 1 }).lean(),
      MongoModels.Clinic.countDocuments()
    ]);

    const statusCounts = {
      CONFIRMED: appointments.filter((a) => a.status === 'CONFIRMED').length,
      PENDING: appointments.filter((a) => a.status === 'PENDING').length,
      COMPLETED: appointments.filter((a) => a.status === 'COMPLETED').length,
      CANCELLED: appointments.filter((a) => a.status === 'CANCELLED').length,
      RESCHEDULED: appointments.filter((a) => a.status === 'RESCHEDULED').length,
      CHECKED_IN: appointments.filter((a) => a.status === 'CHECKED_IN').length
    };

    const deptMap = {};
    doctors.forEach((d) => {
      deptMap[d.department] = (deptMap[d.department] || 0) + 1;
    });
    const departmentStats = Object.keys(deptMap).map((name) => ({
      name,
      doctorCount: deptMap[name],
      appointmentCount: appointments.filter((a) => a.department === name).length
    }));

    const trends = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const iso = d.toISOString().split('T')[0];
      const label = d.toLocaleDateString('en-US', { day: '2-digit', month: 'short' });
      const dayAppts = appointments.filter((a) => a.appointmentDate === iso);
      trends.push({
        date: label,
        bookings: dayAppts.length,
        completed: dayAppts.filter((a) => a.status === 'COMPLETED').length,
        cancelled: dayAppts.filter((a) => a.status === 'CANCELLED').length
      });
    }

    return {
      totalPatients,
      totalDoctors: doctors.length,
      totalAppointments: appointments.length,
      totalClinics,
      statusCounts,
      departmentStats,
      consultationModes: [
        { name: 'In-Person Consultation', value: appointments.filter((a) => a.consultationType === 'IN_PERSON').length },
        { name: 'Video Teleconsultation', value: appointments.filter((a) => a.consultationType === 'VIDEO').length }
      ],
      trends
    };
  }
};

export default mongoStore;
