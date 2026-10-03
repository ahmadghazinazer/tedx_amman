export interface Message {
  id: string;
  type: 'user' | 'bot';
  content: string;
  timestamp: Date;
  links?: ChatbotResponse['links'];
}

export interface ChatbotResponse {
  content: string;
  links?: {
    text: string;
    url: string;
  }[];
}
