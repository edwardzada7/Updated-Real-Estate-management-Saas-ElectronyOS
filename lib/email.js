import { Resend } from 'resend'

const resend = new Resend(process.env.RESEND_API_KEY)

export async function sendWelcomeEmail(email, link, name) {
  try {
    await resend.emails.send({
      from: 'onboarding@resend.dev',
      to: email,
      subject: 'Welcome to ElectronyOS',
      html: `
        <h2>Welcome to ElectronyOS</h2>
        <p>Hello ${name || ''},</p>
        <p>Your account has been created.</p>
        <p>Click the link below to set your password:</p>
        <a href="${link}">Set Your Password</a>
        <p>If you did not request this, ignore this email.</p>
      `
    })
  } catch (error) {
    console.error('Email error:', error)
  }
}
