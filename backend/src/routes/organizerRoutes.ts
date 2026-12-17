import { Router } from 'express';
import { getOrganizerProfile, updateOrganizerProfile } from '../controllers/organizerProfileController';
import { uploadOrganizerProfilePicture } from '../controllers/organizerProfilePictureController';
import { parseOrganizerProfilePicture } from '../middleware/organizerProfilePictureUpload';
import { requireAuth, requireRole } from '../middleware/auth';

const router = Router();

router.get('/profile', requireAuth, requireRole('ORGANIZER'), getOrganizerProfile);
router.put('/profile', requireAuth, requireRole('ORGANIZER'), updateOrganizerProfile);
router.post('/profile-picture', requireAuth, requireRole('ORGANIZER'), parseOrganizerProfilePicture, uploadOrganizerProfilePicture);

export default router;
