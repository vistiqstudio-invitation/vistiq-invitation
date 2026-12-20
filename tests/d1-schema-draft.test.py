"""Offline synthetic test of the D1 schema proposal. No real data or network."""
import pathlib
import sqlite3
import unittest

SCHEMA = pathlib.Path(__file__).resolve().parents[1] / "docs" / "d1-draft" / "schema.sql"

class D1SchemaDraftTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.db.execute("PRAGMA foreign_keys = ON")
        self.db.executescript(SCHEMA.read_text(encoding="utf-8"))
        for user, role in [("test-owner","owner"),("test-reseller","reseller"),("test-client","client"),("test-affiliate","affiliate")]:
            self.db.execute("INSERT INTO identity_users(id) VALUES (?)", (user,))
            self.db.execute("INSERT INTO profiles(id,role) VALUES (?,?)", (user,role))
        self.db.execute("INSERT INTO resellers(id,name,user_id) VALUES ('r1','Test reseller','test-reseller')")
        self.db.execute("INSERT INTO clients(id,name,user_id,reseller_id) VALUES ('c1','Test client','test-client','r1')")
        self.db.execute("INSERT INTO invitations(id,slug,client_id,is_active,category) VALUES (1,'test-legacy','c1',1,'wedding')")
    def tearDown(self):
        self.db.close()
    def rejects(self, statement, params=()):
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(statement, params)
    def test_integrity_and_table_count(self):
        self.assertEqual(self.db.execute("PRAGMA integrity_check").fetchall(), [("ok",)])
        self.assertEqual(self.db.execute("PRAGMA foreign_key_check").fetchall(), [])
        self.assertEqual(self.db.execute("SELECT count(*) FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").fetchone()[0], 25)
    def test_role_enum(self):
        self.rejects("UPDATE profiles SET role='invalid' WHERE id='test-client'")
    def test_fk_rejects_unknown_identity(self):
        self.rejects("INSERT INTO profiles(id,role) VALUES ('unknown','owner')")
    def test_invitation_lookup_identity_and_slug(self):
        self.assertEqual(self.db.execute("SELECT id,client_id FROM invitations WHERE slug=? AND is_active=1",("test-legacy",)).fetchone(), (1,"c1"))
        self.rejects("INSERT INTO invitations(slug) VALUES ('test-legacy')")
    def test_invitation_defaults_and_auto_id(self):
        self.db.execute("INSERT INTO invitations(slug) VALUES ('test-new')")
        self.assertEqual(self.db.execute("SELECT id,category FROM invitations WHERE slug='test-new'").fetchone(), (2,"wedding"))
    def test_invitation_json_and_event_limit(self):
        self.rejects("UPDATE invitations SET events='bad json' WHERE id=1")
        self.rejects("UPDATE invitations SET events='[1,2,3,4,5]' WHERE id=1")
        self.db.execute("UPDATE invitations SET events='[1,2]' WHERE id=1")
    def test_invitation_boolean_and_category(self):
        self.rejects("UPDATE invitations SET is_active=2 WHERE id=1")
        self.rejects("UPDATE invitations SET category='invalid' WHERE id=1")
    def test_rsvp_relationship(self):
        self.db.execute("INSERT INTO rsvp_wishes(invitation_id,name,attendance,message) VALUES (1,'Guest','yes','test')")
        self.rejects("INSERT INTO rsvp_wishes(invitation_id,name,attendance,message) VALUES (999,'Guest','yes','test')")
    def test_exact_rupiah_and_activation_uniqueness(self):
        self.db.execute("INSERT INTO transactions(id,invitation_id,amount,transaction_type) VALUES ('t1',1,20000,'invitation_activation')")
        self.assertEqual(self.db.execute("SELECT amount FROM transactions WHERE id='t1'").fetchone()[0],20000)
        self.rejects("INSERT INTO transactions(id,invitation_id,amount,transaction_type) VALUES ('t2',1,20000,'invitation_activation')")
        self.rejects("INSERT INTO transactions(id,amount) VALUES ('t3',1.5)")
    def test_reseller_subdomain_validation(self):
        self.db.execute("UPDATE resellers SET free_subdomain='valid-test' WHERE id='r1'")
        self.rejects("UPDATE resellers SET free_subdomain='bad!' WHERE id='r1'")
    def test_checkout_unique_order_and_positive_amount(self):
        q="INSERT INTO checkout_orders(id,order_id,package_id,package_name,amount,customer_name,customer_email,customer_phone) VALUES (?,?,?,?,?,?,?,?)"
        self.db.execute(q,("o1","test-order","client","Test",49000,"Synthetic","synthetic@example.invalid","000"))
        self.rejects(q,("o2","test-order","client","Test",49000,"Synthetic","synthetic@example.invalid","000"))
        self.rejects(q,("o3","test-order3","client","Test",0,"Synthetic","synthetic@example.invalid","000"))

if __name__ == "__main__":
    unittest.main(verbosity=2)
