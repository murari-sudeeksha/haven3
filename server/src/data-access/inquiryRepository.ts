import type { InquiryStatus } from '../config/constants';
import type { ChatMessageRow, InquiryRow } from '../types/domain.types';
import { query } from './db';

export interface InquirySummary extends InquiryRow {
  property_title: string;
  property_city: string | null;
  property_price: number;
  property_type: string;
  buyer_name: string;
  buyer_email: string;
  buyer_avatar: string | null;
  seller_name: string;
  seller_email: string;
  seller_avatar: string | null;
  message_count: number;
  last_message_at: Date | null;
}

export interface InquiryDetailRecord {
  inquiry: InquiryRow;
  property: {
    id: string;
    title: string;
    city: string | null;
    state: string | null;
    price: number;
    type: string;
    address: string | null;
  };
  buyer: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    avatar: string | null;
  };
  seller: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    avatar: string | null;
  };
}

export const inquiryRepository = {
  async create(input: {
    propertyId: string;
    buyerId: string;
    sellerId: string;
    message: string;
  }): Promise<InquiryRow> {
    const res = await query<InquiryRow>(
      `INSERT INTO inquiries (property_id, buyer_id, seller_id, message, status)
       VALUES ($1, $2, $3, $4, 'OPEN')
       RETURNING id, property_id, buyer_id, seller_id, message, status, created_at`,
      [input.propertyId, input.buyerId, input.sellerId, input.message]
    );
    return res.rows[0];
  },

  async findById(id: string): Promise<InquiryRow | null> {
    const res = await query<InquiryRow>(
      `SELECT id, property_id, buyer_id, seller_id, message, status, created_at
       FROM inquiries
       WHERE id = $1
       LIMIT 1`,
      [id]
    );
    return res.rows[0] ?? null;
  },

  async findDetailById(id: string): Promise<InquiryDetailRecord | null> {
    const res = await query<
      InquiryRow & {
        property_title: string;
        property_city: string | null;
        property_state: string | null;
        property_price: string;
        property_type: string;
        property_address: string | null;
        buyer_name: string;
        buyer_email: string;
        buyer_phone: string | null;
        buyer_avatar: string | null;
        seller_name: string;
        seller_email: string;
        seller_phone: string | null;
        seller_avatar: string | null;
      }
    >(
      `SELECT i.id, i.property_id, i.buyer_id, i.seller_id, i.message, i.status, i.created_at,
              p.title AS property_title, p.city AS property_city, p.state AS property_state,
              p.price AS property_price, p.type AS property_type, p.address AS property_address,
              b.name AS buyer_name, b.email AS buyer_email, b.phone AS buyer_phone, b.avatar AS buyer_avatar,
              s.name AS seller_name, s.email AS seller_email, s.phone AS seller_phone, s.avatar AS seller_avatar
       FROM inquiries i
       JOIN properties p ON p.id = i.property_id
       JOIN users b ON b.id = i.buyer_id
       JOIN users s ON s.id = i.seller_id
       WHERE i.id = $1
       LIMIT 1`,
      [id]
    );

    const row = res.rows[0];
    if (!row) {
      return null;
    }

    return {
      inquiry: {
        id: row.id,
        property_id: row.property_id,
        buyer_id: row.buyer_id,
        seller_id: row.seller_id,
        message: row.message,
        status: row.status,
        created_at: row.created_at
      },
      property: {
        id: row.property_id,
        title: row.property_title,
        city: row.property_city,
        state: row.property_state,
        price: Number(row.property_price),
        type: row.property_type,
        address: row.property_address
      },
      buyer: {
        id: row.buyer_id,
        name: row.buyer_name,
        email: row.buyer_email,
        phone: row.buyer_phone,
        avatar: row.buyer_avatar
      },
      seller: {
        id: row.seller_id,
        name: row.seller_name,
        email: row.seller_email,
        phone: row.seller_phone,
        avatar: row.seller_avatar
      }
    };
  },

  async findForParticipant(
    participantColumn: 'buyer_id' | 'seller_id',
    userId: string,
    options: { status?: InquiryStatus; page: number; limit: number }
  ): Promise<{ items: InquirySummary[]; total: number }> {
    // Fixed column whitelist (never user-supplied).
    const col = participantColumn === 'buyer_id' ? 'i.buyer_id' : 'i.seller_id';
    const conditions: string[] = [`${col} = $1`];
    const params: unknown[] = [userId];

    if (options.status) {
      params.push(options.status);
      conditions.push(`i.status = $${params.length}`);
    }

    const whereClause = conditions.join(' AND ');

    const countRes = await query<{ count: string }>(
      `SELECT COUNT(*)::text AS count
       FROM inquiries i
       WHERE ${whereClause}`,
      params
    );
    const total = Number(countRes.rows[0]?.count ?? '0');

    const offset = (options.page - 1) * options.limit;
    const dataParams = [...params, options.limit, offset];
    const res = await query<
      InquiryRow & {
        property_title: string;
        property_city: string | null;
        property_price: string;
        property_type: string;
        buyer_name: string;
        buyer_email: string;
        buyer_avatar: string | null;
        seller_name: string;
        seller_email: string;
        seller_avatar: string | null;
        message_count: string;
        last_message_at: Date | null;
      }
    >(
      `SELECT i.id, i.property_id, i.buyer_id, i.seller_id, i.message, i.status, i.created_at,
              p.title AS property_title, p.city AS property_city,
              p.price AS property_price, p.type AS property_type,
              b.name AS buyer_name, b.email AS buyer_email, b.avatar AS buyer_avatar,
              s.name AS seller_name, s.email AS seller_email, s.avatar AS seller_avatar,
              (SELECT COUNT(*)::text FROM chat_messages cm WHERE cm.inquiry_id = i.id) AS message_count,
              (SELECT MAX(cm.created_at) FROM chat_messages cm WHERE cm.inquiry_id = i.id) AS last_message_at
       FROM inquiries i
       JOIN properties p ON p.id = i.property_id
       JOIN users b ON b.id = i.buyer_id
       JOIN users s ON s.id = i.seller_id
       WHERE ${whereClause}
       ORDER BY i.created_at DESC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    return {
      items: res.rows.map((r) => ({
        ...r,
        property_price: Number(r.property_price),
        message_count: Number(r.message_count)
      })),
      total
    };
  },

  async updateStatus(id: string, status: InquiryStatus): Promise<InquiryRow | null> {
    const res = await query<InquiryRow>(
      `UPDATE inquiries
       SET status = $1
       WHERE id = $2
       RETURNING id, property_id, buyer_id, seller_id, message, status, created_at`,
      [status, id]
    );
    return res.rows[0] ?? null;
  },

  async createChatMessage(input: {
    inquiryId: string;
    senderId: string;
    body: string;
  }): Promise<ChatMessageRow> {
    const res = await query<ChatMessageRow>(
      `INSERT INTO chat_messages (inquiry_id, sender_id, body)
       VALUES ($1, $2, $3)
       RETURNING id, inquiry_id, sender_id, body, created_at`,
      [input.inquiryId, input.senderId, input.body]
    );
    return res.rows[0];
  },

  async getChatMessages(
    inquiryId: string,
    options: { page: number; limit: number }
  ): Promise<{ items: ChatMessageRow[]; total: number }> {
    const countRes = await query<{ count: string }>(
      `SELECT COUNT(*)::text AS count
       FROM chat_messages
       WHERE inquiry_id = $1`,
      [inquiryId]
    );
    const total = Number(countRes.rows[0]?.count ?? '0');

    const offset = (options.page - 1) * options.limit;
    const res = await query<ChatMessageRow>(
      `SELECT id, inquiry_id, sender_id, body, created_at
       FROM chat_messages
       WHERE inquiry_id = $1
       ORDER BY created_at ASC, id ASC
       LIMIT $2 OFFSET $3`,
      [inquiryId, options.limit, offset]
    );

    return {
      items: res.rows,
      total
    };
  }
};
