CREATE TABLE storefront_content (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  announcement text NOT NULL CHECK (char_length(announcement) BETWEEN 3 AND 80),
  hero_first_line text NOT NULL CHECK (char_length(hero_first_line) BETWEEN 2 AND 22),
  hero_second_line text NOT NULL CHECK (char_length(hero_second_line) BETWEEN 2 AND 18),
  hero_accent text NOT NULL CHECK (char_length(hero_accent) BETWEEN 2 AND 14),
  revised_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO storefront_content (announcement, hero_first_line, hero_second_line, hero_accent)
VALUES ('Free delivery across Pakistan', 'Not made', 'to', 'follow.');
