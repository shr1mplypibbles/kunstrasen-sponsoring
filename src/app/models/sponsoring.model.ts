export interface Tile {
  id: string;
  col: number;
  row: number;
  x: number;
  y: number;
  width: number;
  height: number;
  status: 'available' | 'selected' | 'sold';
  owner?: string;
}

export interface PersonalData {
  firstName: string;
  lastName: string;
  email: string;
  message: string;
  birthDate: Date | null;
  photoDataUrl?: string | null;
}

export interface PaymentData {
  method: 'invoice' | 'paypal'; // Option 1: Rechnung, Option 2: z.B. PayPal / Lastschrift
  invoiceEmail?: string;
  street?: string;
  zipCode?: string;
  city?: string;
}
