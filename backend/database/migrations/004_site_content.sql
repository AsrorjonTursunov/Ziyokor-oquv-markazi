-- Phase 5: exam results list, notifications page and the public website.
CREATE INDEX idx_results_date ON results(exam_date);
CREATE INDEX idx_results_public ON results(exam_date) WHERE is_public = 1;
CREATE INDEX idx_notifications_type ON notifications(type, created_at);
CREATE INDEX idx_testimonials_published ON testimonials(sort_order) WHERE is_published = 1;
