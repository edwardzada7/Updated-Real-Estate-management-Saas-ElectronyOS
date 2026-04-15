import { Resend } from 'resend'

const resend = new Resend(process.env.RESEND_API_KEY)

export async function sendWelcomeEmail(email, link, name) {
  console.log(`[Email] Attempting to send welcome email to: ${email}`)
  console.log(`[Email] Reset link provided: ${link ? 'YES' : 'NO'}`)

  if (!process.env.RESEND_API_KEY) {
    console.error('[Email] RESEND_API_KEY is not set. Skipping email send.')
    return { success: false, error: 'RESEND_API_KEY not configured' }
  }

  try {
    const { data, error } = await resend.emails.send({
      from: 'ElectronyOS <no-reply@electrony.xyz>',
      to: email,
      subject: 'Welcome to ElectronyOS — Set Your Password',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2 style="color: #4F46E5;">Welcome to ElectronyOS</h2>
          <p>Hello ${name || 'there'},</p>
          <p>Your account has been created successfully.</p>
          <p>Click the button below to set your password and get started:</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${link}" 
               style="background-color: #4F46E5; color: white; padding: 12px 30px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">
              Set Your Password
            </a>
          </div>
          <p style="color: #666; font-size: 14px;">Or copy and paste this link into your browser:</p>
          <p style="color: #4F46E5; word-break: break-all; font-size: 13px;">${link}</p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
          <p style="color: #999; font-size: 12px;">If you did not request this, please ignore this email.</p>
        </div>
      `
    })

    if (error) {
      console.error('[Email] Resend API error:', JSON.stringify(error))
      return { success: false, error: error.message || 'Resend API error' }
    }

    console.log(`[Email] Successfully sent to ${email}. Message ID: ${data?.id}`)
    return { success: true, messageId: data?.id }
  } catch (error) {
    console.error('[Email] Exception while sending:', error?.message || error)
    return { success: false, error: error?.message || 'Unknown email error' }
  }
}
