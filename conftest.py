# conftest.py — ensures the project root is on sys.path for all test imports
import sys
import os

sys.path.insert(0, os.path.abspath(os.path.dirname(__file__)))
