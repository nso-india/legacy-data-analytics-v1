# Generated migration to add Language model
from django.db import migrations, models
import uuid


class Migration(migrations.Migration):

    initial = False

    dependencies = [
        ('chat', '0005_tabledatasnapshot_caption_text'),
    ]

    operations = [
        migrations.CreateModel(
            name='Language',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ('code', models.CharField(help_text="Language code (e.g., 'en', 'hi', 'kn')", max_length=10, unique=True)),
                ('name', models.CharField(help_text="Language name (e.g., 'English', 'Hindi', 'Kannada')", max_length=100)),
                ('is_active', models.BooleanField(default=True, help_text="Whether this language is available for selection")),
                ('display_order', models.IntegerField(default=0, help_text="Order in which to display in dropdown (lower = first)")),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
            ],
            options={
                'ordering': ['display_order', 'name'],
                'verbose_name': 'Language',
                'verbose_name_plural': 'Languages',
            },
        ),
    ]
