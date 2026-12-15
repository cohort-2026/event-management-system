import type { EventType } from '@/types/event';

export interface TicketForm {
  name: string;
  description: string;
  price: string;
  quantity: string;
  isFree: boolean;
  soldQuantity: number;
}

export interface EventForm {
  title: string;
  description: string;
  category: string;
  categoryOther: string;
  eventType: EventType;
  venue: string;
  meetingDetails: string;
  directions: string;
  parkingInformation: string;
  startTime: string;
  endTime: string;
  registrationOpensAt: string;
  registrationClosesAt: string;
  capacity: string;
  vendorStandsAvailable: string;
  vendorStandRatePerSqm: string;
  bannerImageUrl: string;
  ticketTypes: TicketForm[];
}

export interface EventCreationProgress {
  form: EventForm;
  step: number;
}
