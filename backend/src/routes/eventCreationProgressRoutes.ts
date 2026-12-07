import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { requireApprovedOrganizerProfile, requireAuth, requireRole } from '../middleware/auth';

const router = Router();
router.use(requireAuth, requireRole('ORGANIZER'), requireApprovedOrganizerProfile);

const formFields = [
  'title', 'description', 'category', 'categoryOther', 'eventType', 'venue',
  'meetingDetails', 'directions', 'parkingInformation', 'startTime', 'endTime',
  'registrationOpensAt', 'registrationClosesAt', 'capacity', 'vendorStandsAvailable',
  'vendorStandRatePerSqm', 'bannerImageUrl',
] as const;
const ticketFields = ['name', 'description', 'price', 'quantity', 'isFree', 'soldQuantity'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validProgress(value: unknown): boolean {
  if (!isRecord(value) || Object.keys(value).some(key => key !== 'form' && key !== 'step')) return false;
  if (!Number.isInteger(value.step) || typeof value.step !== 'number' || value.step < 0 || value.step > 3) return false;
  const form = value.form;
  if (!isRecord(form) || Object.keys(form).some(key => key !== 'ticketTypes' && !formFields.some(field => field === key))) return false;
  if (!formFields.every(field => typeof form[field] === 'string' && form[field].length <= 10000)) return false;
  if (form.eventType !== 'IN_PERSON' && form.eventType !== 'ONLINE' && form.eventType !== 'HYBRID') return false;
  if (!Array.isArray(form.ticketTypes) || form.ticketTypes.length < 1 || form.ticketTypes.length > 20) return false;
  return form.ticketTypes.every(ticket => isRecord(ticket) &&
    Object.keys(ticket).every(key => ticketFields.includes(key)) &&
    ['name', 'description', 'price', 'quantity'].every(key => typeof ticket[key] === 'string' && ticket[key].length <= 10000) &&
    typeof ticket.isFree === 'boolean' &&
    typeof ticket.soldQuantity === 'number' && Number.isSafeInteger(ticket.soldQuantity) && ticket.soldQuantity >= 0);
}

router.get('/', async (req, res) => {
  const progress = await prisma.eventCreationProgress.findUnique({ where: { userId: req.user!.id } });
  if (progress && !validProgress(progress.data)) {
    return res.status(500).json({ success: false, message: 'Saved event creation progress is invalid.' });
  }
  return res.json({ success: true, data: progress?.data ?? null });
});

router.put('/', async (req, res) => {
  if (!validProgress(req.body)) {
    return res.status(400).json({ success: false, message: 'Invalid event creation progress.' });
  }
  const userId = req.user!.id;
  await prisma.eventCreationProgress.upsert({
    where: { userId },
    create: { userId, data: req.body },
    update: { data: req.body },
  });
  return res.json({ success: true, message: 'Event creation progress saved.' });
});

router.delete('/', async (req, res) => {
  await prisma.eventCreationProgress.deleteMany({ where: { userId: req.user!.id } });
  res.json({ success: true, message: 'Event creation progress cleared.' });
});

export default router;
