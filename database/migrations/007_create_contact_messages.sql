BEGIN;

CREATE TABLE IF NOT EXISTS contact_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name varchar(150) NOT NULL,
  email varchar(320) NOT NULL,
  subject varchar(255) NOT NULL,
  message text NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'new',
  is_read boolean NOT NULL DEFAULT false,
  replied_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT contact_messages_status_check CHECK (status IN ('new', 'in_progress', 'closed', 'spam')),
  CONSTRAINT contact_messages_email_check CHECK (email = lower(btrim(email)))
);

CREATE TABLE IF NOT EXISTS message_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES contact_messages(id) ON DELETE CASCADE,
  admin_user_id uuid REFERENCES admin_users(id) ON DELETE SET NULL,
  note text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS message_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES contact_messages(id) ON DELETE CASCADE,
  recipient_email varchar(320) NOT NULL,
  subject varchar(255) NOT NULL,
  body text NOT NULL,
  delivery_status varchar(20) NOT NULL DEFAULT 'pending',
  provider_message_id varchar(255),
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT message_replies_status_check CHECK (
    delivery_status IN ('pending', 'sent', 'failed')
  ),
  CONSTRAINT message_replies_sent_check CHECK (
    (delivery_status = 'sent' AND sent_at IS NOT NULL)
    OR (delivery_status <> 'sent')
  )
);

COMMIT;
