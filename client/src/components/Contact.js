import React from 'react';

function Contact() {
  const socialLinks = [
    {
      name: 'TikTok',
      icon: 'bi-tiktok',
      url: 'https://www.tiktok.com/@rmodz',
      color: '#000000',
    },
    {
      name: 'WhatsApp',
      icon: 'bi-whatsapp',
      url: 'https://whatsapp.com/channel/rmodz',
      color: '#25D366',
    },
    {
      name: 'Telegram',
      icon: 'bi-telegram',
      url: 'https://t.me/rmodz',
      color: '#0088cc',
    },
    {
      name: 'Instagram',
      icon: 'bi-instagram',
      url: 'https://www.instagram.com/rmodz',
      color: '#E4405F',
    },
  ];

  return (
    <div className="container">
      <div className="contact-page fade-in">
        <div className="contact-header">
          <h1>
            <i className="bi bi-people-fill"></i> Contact Admin
          </h1>
          <p className="text-muted">
            Get in touch with us through any of these platforms
          </p>
        </div>

        <div className="contact-cards">
          {socialLinks.map((social, index) => (
            <a
              key={index}
              href={social.url}
              target="_blank"
              rel="noopener noreferrer"
              className="contact-card"
            >
              <div className="contact-card-icon">
                <i className={`bi ${social.icon}`}></i>
              </div>
              <h3>{social.name}</h3>
              <p>Click to visit our {social.name}</p>
            </a>
          ))}
        </div>

        <div className="contact-info">
          <div className="contact-info-card">
            <h3>
              <i className="bi bi-clock"></i> Response Time
            </h3>
            <p>We usually respond within 24 hours</p>
          </div>
          <div className="contact-info-card">
            <h3>
              <i className="bi bi-shield-check"></i> Support
            </h3>
            <p>For any issues, questions, or script requests, don't hesitate to contact us</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Contact;
