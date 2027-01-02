"""
GitDecode — Email Service
=========================
SMTP-based email sending for Pro upgrade notifications.
Uses Gmail SMTP with TLS (App Password authentication).
"""

import html
import logging
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart

from app.core.config import get_settings

logger = logging.getLogger(__name__)


def _safe_header(value: str) -> str:
    """Strip CR/LF characters to prevent email header injection."""
    return str(value or "").replace("\r", " ").replace("\n", " ").strip()


def _get_approval_html(first_name: str, github_username: str) -> str:
    """Generate the HTML body for a Pro approval email."""
    safe_first = html.escape(str(first_name or "there"))
    safe_user = html.escape(str(github_username or "user"))
    return f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="margin:0;padding:0;background-color:#0e0d0b;font-family:'Courier New',Courier,monospace;">
        <div style="max-width:600px;margin:0 auto;padding:40px 24px;">
            <!-- Header -->
            <div style="border-bottom:1px solid #211f19;padding-bottom:24px;margin-bottom:32px;">
                <h1 style="color:#d8d3c5;font-size:24px;margin:0 0 8px 0;">
                    <span style="color:#83c167;">Git</span><span style="color:#d8d3c5;">Decode</span>
                </h1>
                <p style="color:#8b8270;font-size:12px;margin:0;text-transform:uppercase;letter-spacing:0.05em;">
                    subscription_notification.sh
                </p>
            </div>
            
            <!-- Status Badge -->
            <div style="background:rgba(131,193,103,0.08);border:1px solid rgba(131,193,103,0.2);padding:12px 16px;margin-bottom:24px;">
                <span style="color:#83c167;font-size:13px;font-weight:bold;">✓ PRO SUBSCRIPTION APPROVED</span>
            </div>
            
            <!-- Body -->
            <div style="color:#d8d3c5;font-size:14px;line-height:1.7;">
                <p style="margin:0 0 16px 0;">
                    <span style="color:#8b8270;">// </span>Hey {safe_first},
                </p>
                <p style="margin:0 0 16px 0;">
                    Your <span style="color:#83c167;font-weight:bold;">GitDecode Developer (Pro)</span> subscription 
                    has been activated for your GitHub account 
                    <span style="color:#d8a657;">@{safe_user}</span>.
                </p>
                <p style="margin:0 0 8px 0;color:#8b8270;">
                    // Your Pro features are now unlocked:
                </p>
                <div style="padding-left:16px;margin-bottom:24px;">
                    <p style="margin:4px 0;color:#d8d3c5;">
                        <span style="color:#83c167;">✓</span> Public &amp; Private repositories sync
                    </p>
                    <p style="margin:4px 0;color:#d8d3c5;">
                        <span style="color:#83c167;">✓</span> Depth-3 Deep-Scan BFS graph walk
                    </p>
                    <p style="margin:4px 0;color:#d8d3c5;">
                        <span style="color:#83c167;">✓</span> Priority ingestion queuing
                    </p>
                    <p style="margin:4px 0;color:#d8d3c5;">
                        <span style="color:#83c167;">✓</span> Pre-warmed Gemini Context Caching
                    </p>
                    <p style="margin:4px 0;color:#d8d3c5;">
                        <span style="color:#83c167;">✓</span> Unlimited diagram compilations
                    </p>
                    <p style="margin:4px 0;color:#d8d3c5;">
                        <span style="color:#83c167;">✓</span> Dedicated Slack priority channel
                    </p>
                </div>
                <p style="margin:0 0 8px 0;color:#8b8270;">
                    // Your subscription is valid for <span style="color:#d8a657;">1 year</span> from today.
                </p>
                
                <!-- CTA Button -->
                <div style="margin:32px 0;">
                    <a href="https://gitdecode.app/dashboard" 
                       style="display:inline-block;background:#83c167;color:#0e0d0b;padding:12px 24px;text-decoration:none;font-weight:bold;font-size:13px;font-family:'Courier New',monospace;text-transform:uppercase;">
                        Open Dashboard →
                    </a>
                </div>
            </div>
            
            <!-- Footer -->
            <div style="border-top:1px solid #211f19;padding-top:24px;margin-top:32px;">
                <p style="color:#8b8270;font-size:11px;margin:0;">
                    — The GitDecode Team<br>
                    <span style="color:#3a352b;">// This is an automated notification. Do not reply to this email.</span>
                </p>
            </div>
        </div>
    </body>
    </html>
    """


def _get_rejection_html(first_name: str, github_username: str) -> str:
    """Generate the HTML body for a Pro rejection email."""
    safe_first = html.escape(str(first_name or "there"))
    safe_user = html.escape(str(github_username or "user"))
    return f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="margin:0;padding:0;background-color:#0e0d0b;font-family:'Courier New',Courier,monospace;">
        <div style="max-width:600px;margin:0 auto;padding:40px 24px;">
            <!-- Header -->
            <div style="border-bottom:1px solid #211f19;padding-bottom:24px;margin-bottom:32px;">
                <h1 style="color:#d8d3c5;font-size:24px;margin:0 0 8px 0;">
                    <span style="color:#83c167;">Git</span><span style="color:#d8d3c5;">Decode</span>
                </h1>
                <p style="color:#8b8270;font-size:12px;margin:0;text-transform:uppercase;letter-spacing:0.05em;">
                    subscription_notification.sh
                </p>
            </div>
            
            <!-- Status Badge -->
            <div style="background:rgba(224,112,95,0.08);border:1px solid rgba(224,112,95,0.2);padding:12px 16px;margin-bottom:24px;">
                <span style="color:#e0705f;font-size:13px;font-weight:bold;">✗ PRO REQUEST NOT APPROVED</span>
            </div>
            
            <!-- Body -->
            <div style="color:#d8d3c5;font-size:14px;line-height:1.7;">
                <p style="margin:0 0 16px 0;">
                    <span style="color:#8b8270;">// </span>Hey {safe_first},
                </p>
                <p style="margin:0 0 16px 0;">
                    We've reviewed your Pro upgrade request for GitHub account 
                    <span style="color:#d8a657;">@{safe_user}</span>, and unfortunately 
                    we're unable to approve it at this time.
                </p>
                <p style="margin:0 0 16px 0;">
                    This could be due to an invalid coupon code, incomplete information, 
                    or other eligibility criteria.
                </p>
                <p style="margin:0 0 8px 0;color:#8b8270;">
                    // What you can do:
                </p>
                <div style="padding-left:16px;margin-bottom:24px;">
                    <p style="margin:4px 0;color:#d8d3c5;">
                        <span style="color:#d8a657;">→</span> Double-check your coupon code and resubmit
                    </p>
                    <p style="margin:4px 0;color:#d8d3c5;">
                        <span style="color:#d8a657;">→</span> Contact us at gitdecode.support@gmail.com for assistance
                    </p>
                    <p style="margin:4px 0;color:#d8d3c5;">
                        <span style="color:#d8a657;">→</span> Continue using the free Hobby plan
                    </p>
                </div>

                <!-- CTA Button -->
                <div style="margin:32px 0;">
                    <a href="https://gitdecode.app/pricing" 
                       style="display:inline-block;background:#f3eee1;color:#0e0d0b;padding:12px 24px;text-decoration:none;font-weight:bold;font-size:13px;font-family:'Courier New',monospace;text-transform:uppercase;">
                        View Plans →
                    </a>
                </div>
            </div>
            
            <!-- Footer -->
            <div style="border-top:1px solid #211f19;padding-top:24px;margin-top:32px;">
                <p style="color:#8b8270;font-size:11px;margin:0;">
                    — The GitDecode Team<br>
                    <span style="color:#3a352b;">// This is an automated notification. Do not reply to this email.</span>
                </p>
            </div>
        </div>
    </body>
    </html>
    """


import asyncio

def _send_email_sync(msg: MIMEMultipart) -> bool:
    """Synchronous helper to connect, login, and send email with a timeout."""
    settings = get_settings()
    smtp_password = settings.ADMIN_EMAIL_PASSWORD.get_secret_value()
    if not settings.ADMIN_EMAIL_ADDRESS or not smtp_password:
        logger.warning("Email credentials not configured. Skipping email.")
        return False
    try:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
            server.starttls()
            server.login(settings.ADMIN_EMAIL_ADDRESS, smtp_password)
            server.send_message(msg)
        return True
    except Exception as e:
        logger.error("SMTP send failed: %s", str(e))
        return False


async def send_pro_approval_email(
    to_email: str,
    first_name: str,
    github_username: str,
) -> bool:
    """Send a styled HTML email notifying the user their Pro upgrade was approved."""
    settings = get_settings()
    
    if not settings.ADMIN_EMAIL_ADDRESS or not settings.ADMIN_EMAIL_PASSWORD.get_secret_value():
        logger.warning("Email credentials not configured. Skipping approval email.")
        return False
    
    msg = MIMEMultipart("alternative")
    msg["Subject"] = "🚀 GitDecode Pro — Your Upgrade Has Been Approved!"
    msg["From"] = f"GitDecode <{settings.ADMIN_EMAIL_ADDRESS}>"
    msg["To"] = _safe_header(to_email)
    
    plain_text = (
        f"Hey {first_name},\n\n"
        f"Your GitDecode Developer (Pro) subscription has been activated for @{github_username}.\n\n"
        f"You now have access to all Pro features for 1 year.\n\n"
        f"Head to your dashboard: https://gitdecode.app/dashboard\n\n"
        f"— The GitDecode Team"
    )
    
    html_content = _get_approval_html(first_name, github_username)
    
    msg.attach(MIMEText(plain_text, "plain"))
    msg.attach(MIMEText(html_content, "html"))
    
    success = await asyncio.to_thread(_send_email_sync, msg)
    if success:
        logger.info("Pro approval email sent to %s", to_email)
    return success


async def send_pro_rejection_email(
    to_email: str,
    first_name: str,
    github_username: str,
) -> bool:
    """Send a styled HTML email notifying the user their Pro request was rejected."""
    settings = get_settings()
    
    if not settings.ADMIN_EMAIL_ADDRESS or not settings.ADMIN_EMAIL_PASSWORD.get_secret_value():
        logger.warning("Email credentials not configured. Skipping rejection email.")
        return False
    
    msg = MIMEMultipart("alternative")
    msg["Subject"] = "GitDecode — Pro Request Update"
    msg["From"] = f"GitDecode <{settings.ADMIN_EMAIL_ADDRESS}>"
    msg["To"] = _safe_header(to_email)
    
    plain_text = (
        f"Hey {first_name},\n\n"
        f"We've reviewed your Pro upgrade request for @{github_username}, "
        f"and unfortunately we're unable to approve it at this time.\n\n"
        f"You can resubmit with a valid coupon code or contact gitdecode.support@gmail.com.\n\n"
        f"— The GitDecode Team"
    )
    
    html_content = _get_rejection_html(first_name, github_username)
    
    msg.attach(MIMEText(plain_text, "plain"))
    msg.attach(MIMEText(html_content, "html"))
    
    success = await asyncio.to_thread(_send_email_sync, msg)
    if success:
        logger.info("Pro rejection email sent to %s", to_email)
    return success


def _get_feedback_html(sender_name: str, sender_email: str, message_text: str) -> str:
    """Generate HTML body for user feedback notification email."""
    # Escape HTML special chars for safe rendering in email client
    import html
    safe_name = html.escape(sender_name)
    safe_email = html.escape(sender_email)
    safe_msg = html.escape(message_text).replace('\n', '<br>')

    return f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="margin:0;padding:0;background-color:#0e0d0b;font-family:'Courier New',Courier,monospace;">
        <div style="max-width:600px;margin:0 auto;padding:40px 24px;">
            <!-- Header -->
            <div style="border-bottom:1px solid #211f19;padding-bottom:24px;margin-bottom:32px;">
                <h1 style="color:#d8d3c5;font-size:24px;margin:0 0 8px 0;">
                    <span style="color:#83c167;">Git</span><span style="color:#d8d3c5;">Decode</span>
                </h1>
                <p style="color:#8b8270;font-size:12px;margin:0;text-transform:uppercase;letter-spacing:0.05em;">
                    feedback.go // website_feedback_received
                </p>
            </div>
            
            <!-- Status Badge -->
            <div style="background:rgba(131,193,103,0.08);border:1px solid rgba(131,193,103,0.2);padding:12px 16px;margin-bottom:24px;">
                <span style="color:#83c167;font-size:13px;font-weight:bold;">★ NEW USER FEEDBACK SUBMITTED</span>
            </div>
            
            <!-- Body -->
            <div style="color:#d8d3c5;font-size:14px;line-height:1.7;">
                <p style="margin:0 0 12px 0;">
                    <span style="color:#8b8270;">// Sender Details:</span>
                </p>
                <div style="background:#161410;border:1px solid #211f19;padding:16px;margin-bottom:24px;">
                    <p style="margin:0 0 8px 0;color:#d8d3c5;">
                        <strong style="color:#8b8270;">Name:</strong> {safe_name}
                    </p>
                    <p style="margin:0;color:#d8d3c5;">
                        <strong style="color:#8b8270;">Email:</strong> <a href="mailto:{safe_email}" style="color:#d8a657;text-decoration:none;">{safe_email}</a>
                    </p>
                </div>

                <p style="margin:0 0 12px 0;">
                    <span style="color:#8b8270;">// Feedback Message:</span>
                </p>
                <div style="background:#161410;border:1px solid #211f19;padding:16px;white-space:pre-wrap;color:#d8d3c5;font-family:'Courier New',Courier,monospace;">{safe_msg}</div>
            </div>
            
            <!-- Footer -->
            <div style="border-top:1px solid #211f19;padding-top:24px;margin-top:32px;">
                <p style="color:#8b8270;font-size:11px;margin:0;">
                    — GitDecode Website System<br>
                    <span style="color:#3a352b;">// Reply directly to this email to respond to {safe_name}.</span>
                </p>
            </div>
        </div>
    </body>
    </html>
    """


async def send_feedback_email(
    sender_name: str,
    sender_email: str,
    message: str,
) -> bool:
    """Send user feedback submission email to gitdecode.support@gmail.com."""
    settings = get_settings()
    recipient_email = "gitdecode.support@gmail.com"
    
    if not settings.ADMIN_EMAIL_ADDRESS or not settings.ADMIN_EMAIL_PASSWORD.get_secret_value():
        logger.warning("SMTP email credentials not configured. Skipping feedback email delivery.")
        return False
    
    try:
        safe_sender_name = _safe_header(sender_name)
        safe_sender_email = _safe_header(sender_email)
        msg = MIMEMultipart("alternative")
        msg["Subject"] = f"📥 GitDecode Feedback from {safe_sender_name}"
        msg["From"] = f"GitDecode Feedback <{settings.ADMIN_EMAIL_ADDRESS}>"
        msg["To"] = recipient_email
        msg["Reply-To"] = safe_sender_email
        
        plain_text = (
            f"New User Feedback Received\n"
            f"==========================\n\n"
            f"Name: {sender_name}\n"
            f"Email: {sender_email}\n\n"
            f"Message:\n{message}\n"
        )
        
        html_content = _get_feedback_html(sender_name, sender_email, message)
        
        msg.attach(MIMEText(plain_text, "plain"))
        msg.attach(MIMEText(html_content, "html"))
        
        success = await asyncio.to_thread(_send_email_sync, msg)
        if success:
            logger.info("Feedback email from %s (%s) sent to %s", sender_name, sender_email, recipient_email)
        return success
    except Exception as e:
        logger.error("Failed to send feedback email: %s", str(e))
        return False


def _get_pro_request_admin_html(req_data: dict) -> str:
    """Generate HTML body for Pro request admin notification email."""
    import html
    gh_user = html.escape(str(req_data.get("github_username", "N/A")))
    gh_email = html.escape(str(req_data.get("github_email", "N/A")))
    first = html.escape(str(req_data.get("first_name", "")))
    last = html.escape(str(req_data.get("last_name", "")))
    email = html.escape(str(req_data.get("email", "N/A")))
    mobile = html.escape(str(req_data.get("mobile", "N/A")))
    address = html.escape(str(req_data.get("address", "N/A")))
    coupon = html.escape(str(req_data.get("coupon_code", "N/A")))

    return f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="margin:0;padding:0;background-color:#0e0d0b;font-family:'Courier New',Courier,monospace;">
        <div style="max-width:600px;margin:0 auto;padding:40px 24px;">
            <!-- Header -->
            <div style="border-bottom:1px solid #211f19;padding-bottom:24px;margin-bottom:32px;">
                <h1 style="color:#d8d3c5;font-size:24px;margin:0 0 8px 0;">
                    <span style="color:#83c167;">Git</span><span style="color:#d8d3c5;">Decode</span>
                </h1>
                <p style="color:#8b8270;font-size:12px;margin:0;text-transform:uppercase;letter-spacing:0.05em;">
                    pro_request_notification.sh
                </p>
            </div>
            
            <!-- Status Badge -->
            <div style="background:rgba(216,166,87,0.08);border:1px solid rgba(216,166,87,0.25);padding:12px 16px;margin-bottom:24px;">
                <span style="color:#d8a657;font-size:13px;font-weight:bold;">⚡ NEW PRO PLAN UPGRADE REQUEST</span>
            </div>
            
            <!-- Body -->
            <div style="color:#d8d3c5;font-size:14px;line-height:1.7;">
                <p style="margin:0 0 12px 0;color:#8b8270;">
                    // GitHub Account:
                </p>
                <div style="background:#161410;border:1px solid #211f19;padding:16px;margin-bottom:20px;">
                    <p style="margin:0 0 8px 0;color:#d8d3c5;">
                        <strong style="color:#8b8270;">Username:</strong> <span style="color:#d8a657;">@{gh_user}</span>
                    </p>
                    <p style="margin:0;color:#d8d3c5;">
                        <strong style="color:#8b8270;">Account Email:</strong> {gh_email}
                    </p>
                </div>

                <p style="margin:0 0 12px 0;color:#8b8270;">
                    // Applicant Details:
                </p>
                <div style="background:#161410;border:1px solid #211f19;padding:16px;margin-bottom:24px;">
                    <p style="margin:0 0 8px 0;color:#d8d3c5;">
                        <strong style="color:#8b8270;">Full Name:</strong> {first} {last}
                    </p>
                    <p style="margin:0 0 8px 0;color:#d8d3c5;">
                        <strong style="color:#8b8270;">Contact Email:</strong> <a href="mailto:{email}" style="color:#83c167;text-decoration:none;">{email}</a>
                    </p>
                    <p style="margin:0 0 8px 0;color:#d8d3c5;">
                        <strong style="color:#8b8270;">Mobile:</strong> {mobile}
                    </p>
                    <p style="margin:0 0 8px 0;color:#d8d3c5;">
                        <strong style="color:#8b8270;">Address:</strong> {address}
                    </p>
                    <p style="margin:0;color:#d8d3c5;">
                        <strong style="color:#8b8270;">Coupon Code:</strong> <span style="color:#83c167;font-weight:bold;">{coupon}</span>
                    </p>
                </div>

                <!-- CTA Button -->
                <div style="margin:32px 0;">
                    <a href="https://gitdecode.app/admin" 
                       style="display:inline-block;background:#83c167;color:#0e0d0b;padding:12px 24px;text-decoration:none;font-weight:bold;font-size:13px;font-family:'Courier New',monospace;text-transform:uppercase;">
                        Review in Admin Panel →
                    </a>
                </div>
            </div>
            
            <!-- Footer -->
            <div style="border-top:1px solid #211f19;padding-top:24px;margin-top:32px;">
                <p style="color:#8b8270;font-size:11px;margin:0;">
                    — GitDecode Pro System<br>
                    <span style="color:#3a352b;">// Automated admin notification for @{gh_user}.</span>
                </p>
            </div>
        </div>
    </body>
    </html>
    """


async def send_pro_request_notification_email(req_data: dict) -> bool:
    """Send Pro request notification email to gitdecode.support@gmail.com."""
    settings = get_settings()
    recipient_email = "gitdecode.support@gmail.com"
    gh_user = req_data.get("github_username", "Developer")
    first_name = req_data.get("first_name", "")
    
    if not settings.ADMIN_EMAIL_ADDRESS or not settings.ADMIN_EMAIL_PASSWORD.get_secret_value():
        logger.warning("SMTP credentials not configured. Skipping Pro request admin email notification.")
        return False
    
    try:
        safe_gh_user = _safe_header(gh_user)
        safe_first_name = _safe_header(first_name)
        safe_reply = _safe_header(req_data.get("email") or settings.ADMIN_EMAIL_ADDRESS)
        msg = MIMEMultipart("alternative")
        msg["Subject"] = f"⚡ New Pro Plan Request from @{safe_gh_user} ({safe_first_name})"
        msg["From"] = f"GitDecode Pro Requests <{settings.ADMIN_EMAIL_ADDRESS}>"
        msg["To"] = recipient_email
        msg["Reply-To"] = safe_reply
        
        plain_text = (
            f"New Pro Upgrade Request Submitted\n"
            f"================================\n\n"
            f"GitHub Username: @{gh_user}\n"
            f"GitHub Email: {req_data.get('github_email')}\n"
            f"Applicant Name: {first_name} {req_data.get('last_name', '')}\n"
            f"Contact Email: {req_data.get('email')}\n"
            f"Mobile: {req_data.get('mobile')}\n"
            f"Address: {req_data.get('address')}\n"
            f"Coupon Code: {req_data.get('coupon_code')}\n\n"
            f"Review in Admin Panel: https://gitdecode.app/admin\n"
        )
        
        html_content = _get_pro_request_admin_html(req_data)
        
        msg.attach(MIMEText(plain_text, "plain"))
        msg.attach(MIMEText(html_content, "html"))
        
        success = await asyncio.to_thread(_send_email_sync, msg)
        if success:
            logger.info("Pro request notification email for @%s sent to %s", gh_user, recipient_email)
        return success
    except Exception as e:
        logger.error("Failed to send Pro request admin email: %s", str(e))
        return False


