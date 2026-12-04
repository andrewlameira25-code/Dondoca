import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IPushSubscription extends Document {
  ownerType: 'pro' | 'client';
  profissionalId?: Types.ObjectId;
  clientWhatsapp?: string;
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  userAgent?: string;
  createdAt: Date;
  updatedAt: Date;
}

const PushSubscriptionSchema = new Schema<IPushSubscription>(
  {
    ownerType: { type: String, enum: ['pro', 'client'], required: true },
    profissionalId: { type: Schema.Types.ObjectId, ref: 'Profissional', index: true },
    clientWhatsapp: { type: String, trim: true, index: true },
    endpoint: { type: String, required: true, unique: true },
    keys: {
      p256dh: { type: String, required: true },
      auth: { type: String, required: true }
    },
    userAgent: { type: String, maxlength: 240 }
  },
  {
    timestamps: true,
    collection: 'push_subscriptions'
  }
);

export const PushSubscriptionModel = mongoose.model<IPushSubscription>(
  'PushSubscription',
  PushSubscriptionSchema
);
