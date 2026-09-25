"""
Unit tests for NACE classification engine.
"""
from data_pipeline.classify import CategoryClassifier


def test_classifier_software():
    clf = CategoryClassifier()
    res = clf.classify_nace("62.010")
    assert res["category_id"] == "software-it"
    assert "Software" in res["category_name"]

    res2 = clf.classify_nace("58.210")
    assert res2["category_id"] == "software-it"


def test_classifier_consulting():
    clf = CategoryClassifier()
    res = clf.classify_nace("69.100")
    assert res["category_id"] == "consulting-professional"

    res2 = clf.classify_nace("70.220")
    assert res2["category_id"] == "consulting-professional"


def test_classifier_construction():
    clf = CategoryClassifier()
    res = clf.classify_nace("41.200")
    assert res["category_id"] == "construction-real-estate"


def test_classifier_fallback():
    clf = CategoryClassifier()
    res = clf.classify_nace("99.999")
    assert res["category_id"] == "other"

    res_none = clf.classify_nace(None)
    assert res_none["category_id"] == "other"


def test_get_all_categories():
    clf = CategoryClassifier()
    cats = clf.get_all_categories()
    assert len(cats) >= 7
    ids = [c["id"] for c in cats]
    assert "software-it" in ids
    assert "consulting-professional" in ids
