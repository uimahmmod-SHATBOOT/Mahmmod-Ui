export interface Store {
  id: string;
  name: string;
  description: string;
  botName: string;
  botPersonality: string;
  whatsappNumber: string;
  whatsappLink: string;
  workingHours: string;
  location: string;
  ownerUid: string;
  createdAt: any;
  currency?: string;
  botAvatar?: string;
}

export interface Product {
  id: string;
  name: string;
  price: number;
  description: string;
  inStock: boolean;
  offers: string;
  createdAt: any;
  imageUrl?: string;
}

export interface Order {
  id: string;
  customerName: string;
  customerPhone: string;
  customerCity: string;
  productId: string;
  productName: string;
  price: number;
  status: 'pending' | 'reviewed';
  createdAt: any;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  timestamp: Date;
}
