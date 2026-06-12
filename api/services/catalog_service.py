"""Catalog reads (#19) over the Postgres new model: an Educator's own Learning Paths
(with block/class counts) and a Learner's enrolled Paths."""
from services.db import fetch_all


def educator_paths(educator_id: int, is_admin: bool = False):
    """Learning Paths whose Course is owned by this Educator, with counts.
    An admin (super-user) sees every educator's Paths."""
    where = "TRUE" if is_admin else "c.created_by = :u"
    return fetch_all(
        f"""SELECT lp.id, lp.title, lp.status, c.title AS course_title,
                  (SELECT count(*) FROM blocks b  WHERE b.learning_path_id = lp.id) AS block_count,
                  (SELECT count(*) FROM classes cl WHERE cl.learning_path_id = lp.id) AS class_count
           FROM learning_paths lp
           JOIN courses c ON c.id = lp.course_id
           WHERE {where}
           ORDER BY lp.id""",
        u=educator_id,
    )


def learner_paths(learner_id: int):
    """Paths the Learner is enrolled in (via class enrollment), with block counts."""
    return fetch_all(
        """SELECT e.id AS enrollment_id, lp.id AS path_id, lp.title, c.title AS course_title,
                  (SELECT count(*) FROM blocks b WHERE b.learning_path_id = lp.id) AS block_count
           FROM enrollments e
           JOIN classes cl ON cl.id = e.class_id
           JOIN learning_paths lp ON lp.id = cl.learning_path_id
           JOIN courses c ON c.id = lp.course_id
           WHERE e.learner_id = :u AND lp.status <> 'archived'
           ORDER BY e.id""",
        u=learner_id,
    )
